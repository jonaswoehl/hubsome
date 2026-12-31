import type { Field, MemberAccess, MemberAccessCondition, Resource, SessionCache } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import { onChange } from "@src/scripts/core/cache/core.js";
import { isMemberTemplate } from "@src/scripts/session/member-template.js";
import { getVisibility } from "@src/scripts/shared/visibility.js";

import { createMemberAccessContext, filterReadable, type MemberAccessMe } from "./evaluate.js";
import { getMemberAccess, getMemberAccessResources, isFieldAllowed, memberFieldSecret } from "./rules.js";

/**
 * the member access rules in the frontend context: a signed-in member finds only the items they may read in
 * `@root.<resource>`, and only the fields they may read - a guest only what is open to everybody. it holds for every
 * resource, custom or of hubsome: one with rules (of an admin, an extension or hubsome) is filtered, one without any is
 * not in the context at all (see `getShared`) - so what the pages show and what the api
 * answers a member token never differ
 *
 * which items a member reads is evaluated once per member and resource, not per session, and kept until the items of
 * the resource change, or those of a resource its rules lead through (e.g. `project_collection` for `project`)
 */

/** the uuids a member (or a guest, `guest`) reads, per resource and member */
const readable = new Map<string, Map<string, Set<string>>>();
/** the resources the rules of a resource lead through - `@member` for a rule on a policy, which reads the member */
const dependency = new Map<string, Set<string>>();
let registered = false;

/** 
 * registered on first use - the core cache may not be evaluated yet when this module is 
 */
function ensureRegistered(): void {
    if (registered) {
        return;
    }
    registered = true;
    onChange(resource => {
        if (resource === "*" || resource === "resource" || resource === "field") {
            clearMemberAccessContext();
            return;
        }
        for (const code of [...readable.keys()]) {
            const lead = getDependency(code);
            if (code === resource || lead.has(resource) || (lead.has("@member") && isMemberTemplate(resource))) {
                readable.delete(code);
            }
        }
    });
}

/** 
 * forgets everything evaluated - on boot, when rules or fields change 
 */
export function clearMemberAccessContext(): void {
    readable.clear();
    dependency.clear();
}

/**
 * 
 */
function getRelationSource(resource: string, code: string): string | null {
    const field = core.cache.core.get<Field>("field")?.find(item => item.resource === resource && item.code === code);
    return field && (field.type === "select" || field.type === "multi_select") && field.source_resource ? field.source_resource : null;
}

/**
 * 
 */
function collectDependency(resource: string, condition: MemberAccessCondition | undefined, lead: Set<string>, seen: Set<string>): void {
    if (condition === undefined || typeof condition === "boolean") {
        return;
    }
    if ("and" in condition) {
        condition.and.forEach(part => collectDependency(resource, part, lead, seen));
        return;
    }
    if ("or" in condition) {
        condition.or.forEach(part => collectDependency(resource, part, lead, seen));
        return;
    }
    if ("not" in condition) {
        collectDependency(resource, condition.not, lead, seen);
        return;
    }
    if ("ref" in condition) {
        collectRule(resource, condition.ref, lead, seen);
        return;
    }
    if ("me_resource" in condition) {
        return;
    }
    if ("policy" in condition) {
        lead.add("policy");
        lead.add("@member");
        return;
    }
    if ("referenced_by" in condition) {
        const { resource: source, path } = condition.referenced_by;
        lead.add(source);
        collectPath(source, path, lead);
        collectRule(source, "read", lead, seen);
        return;
    }
    collectPath(resource, condition.path, lead);
}

/** 
 * the resources a path walks through - its last part is read on the item it reaches, not followed 
 */
function collectPath(resource: string, path: string[], lead: Set<string>): void {
    let current = resource;
    for (const part of path.slice(0, -1)) {
        const source = getRelationSource(current, part);
        if (!source) {
            return;
        }
        lead.add(source);
        current = source;
    }
}

/**
 * 
 */
function collectRule(resource: string, action: keyof MemberAccess, lead: Set<string>, seen: Set<string>): void {
    const key = `${resource}:${String(action)}`;
    if (seen.has(key)) {
        return;
    }
    seen.add(key);
    const { rule } = getMemberAccess(resource);
    const condition = rule?.[action];
    if (condition === undefined || (typeof condition === "object" && !isCondition(condition))) {
        return;
    }
    collectDependency(resource, condition as MemberAccessCondition, lead, seen);
}

/**
 * 
 */
function isCondition(value: object): boolean {
    return ["and", "or", "not", "ref", "me_resource", "policy", "referenced_by", "path"].some(key => key in value);
}

/**
 * 
 */
function getDependency(resource: string): Set<string> {
    let lead = dependency.get(resource);
    if (!lead) {
        lead = new Set();
        collectRule(resource, "read", lead, new Set());
        // what a resource of hubsome shows depends on the policies - its own, those of its collections - and on
        // the member they are checked with, see `isVisible` in database/<code>/shared.ts
        if (getVisibility(resource)) {
            ["policy", "collection", "business", "membership", "@member"].forEach(item => lead!.add(item));
        }
        dependency.set(resource, lead);
    }
    return lead;
}

/** 
 * whether a resource is in the frontend context (filtered by the member access) - every resource with rules 
 */
export function isContextFiltered(resource: string): boolean {
    return getMemberAccess(resource).source !== "none";
}

/** 
 * the uuids of a resource a member (null: a guest) reads 
 */
function getReadableUuids(resource: string, me: MemberAccessMe | null): Set<string> {
    ensureRegistered();
    const key = me ? `${me.resource}:${me.uuid}` : "guest";
    let byMember = readable.get(resource);
    if (!byMember) {
        byMember = new Map();
        readable.set(resource, byMember);
    }
    let uuids = byMember.get(key);
    if (!uuids) {
        const items = (core.cache.core.get(resource as string) as unknown as Record<string, unknown>[] | null) ?? [];
        uuids = new Set(filterReadable(resource, items, createMemberAccessContext(me)).map(item => String(item.uuid)));
        byMember.set(key, uuids);
    }
    return uuids;
}

/** 
 * the fields of a resource a member may not read - the secrets of a member always. the columns of the table (e.g. the
 * `price` of an article) only where the rule closes them by name: `field_default` holds for the custom fields alone, as
 * the pages need the likes of `name` and `link`. never the `uuid`, by which an item is found
 */
function getFieldDenied(resource: string): string[] {
    const { rule } = getMemberAccess(resource);
    const code = new Set<string>();
    // an editor field is served with its html, css and js beside it - they are hidden as the field is
    const addEditor = (name: string) => ["", "_html", "_css", "_js"].forEach(suffix => code.add(`${name}${suffix}`));
    for (const item of core.cache.core.get<Field>("field") ?? []) {
        if (item.resource !== resource) {
            continue;
        }
        if (item.type === "editor") {
            addEditor(item.code);
        } else {
            code.add(item.code);
        }
    }
    for (const [name, access] of Object.entries(rule?.field ?? {})) {
        if (access.read === false) {
            addEditor(name.replace(/_html$/, ""));
            code.add(name);
        }
    }
    code.delete("uuid");
    if (isMemberTemplate(resource)) {
        memberFieldSecret.forEach(item => code.add(item));
    }
    return [...code].filter(item => !isFieldAllowed(resource, rule, item, "read"));
}

/**
 * 
 */
function withoutField<T extends Record<string, unknown>>(item: T, denied: string[]): T {
    if (!denied.some(code => code in item)) {
        return item;
    }
    const copy = { ...item };
    denied.forEach(code => delete copy[code]);
    return copy;
}

/** 
 * the items of a resource a member reads, with the fields they read - the items of the cache, copied only to drop fields 
 */
export function getReadableItems<T extends Record<string, unknown>>(resource: string, items: T[], me: MemberAccessMe | null): T[] {
    const uuids = getReadableUuids(resource, me);
    const denied = getFieldDenied(resource);
    return items
        .filter(item => uuids.has(String(item.uuid)))
        .map(item => denied.length > 0 ? withoutField(item, denied) : item);
}

/** 
 * the resources the frontend context holds as lists that have rules: custom resources, and those of hubsome 
 */
function getContextResources(): string[] {
    return getMemberAccessResources().filter(isContextFiltered);
}

/**
 * filters a frontend context by the member access - the lists of resources with rules, the fields of
 * `session.member`, and the pages, posts and articles it holds. `me` is null for a guest
 */
export function applyMemberAccessToContext(context: SessionCache, me: MemberAccessMe | null): void {
    const target = context as unknown as Record<string, unknown>;
    for (const code of getContextResources()) {
        const items = target[code];
        if (Array.isArray(items)) {
            target[code] = getReadableItems(code, items as Record<string, unknown>[], me);
        }
    }
    const member = context.session?.member as unknown as Record<string, unknown> | undefined;
    if (me && member) {
        const { rule } = getMemberAccess(me.resource);
        // the member themselves stay in their session, closed or not - only the fields they may not read go
        const denied = Object.keys(member).filter(key => key !== "uuid"
            && (memberFieldSecret.includes(key) || (rule !== null && !isFieldAllowed(me.resource, rule, key, "read"))));
        if (denied.length > 0) {
            (context.session as unknown as Record<string, unknown>).member = withoutField(member, denied);
        }
        applyMemberAccessToMemberList(context, me);
    }
}

/** 
 * the pages, posts and articles of `session.member`: those the policies open (see `getMember`) as far as the rules let
 * the member read them, with the fields they read. the member of the cache keeps its lists as they are
 */
function applyMemberAccessToMemberList(context: SessionCache, me: MemberAccessMe): void {
    const session = context.session as unknown as { member: Record<string, unknown> };
    const list = Object.fromEntries(["page", "post", "article"]
        .filter(code => Array.isArray(session.member[code]))
        .map(code => [code, getReadableItems(code, session.member[code] as Record<string, unknown>[], me)]));
    session.member = { ...session.member, ...list };
}
