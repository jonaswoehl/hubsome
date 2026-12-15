import type { Extension } from "@src/types/index.js";

import { AsyncLocalStorage } from "node:async_hooks";
import { runUntrusted } from "@src/scripts/shared/sanitize.js";

import core from "@src/scripts/core/index.js";
import { StatusError } from "@src/scripts/shared/status.js";
import { isMemberTemplate } from "@src/scripts/session/member-template.js";
import { runWithEventContext } from "@src/scripts/hook/event/context.js";
import { recordInternalProperty, recordIssuerProperty, recordTimestampProperty } from "@src/scripts/hook/utility/filter-internal-property.js";

import { createMemberAccessContext, evaluateAction, type MemberAccessContext, type MemberAccessMe } from "./evaluate.js";
import { getMemberAccess } from "./rules.js";
import { getReferencedUuids, getRelationFields, isKeyWritable, toRelationUuids } from "./item.js";
import { runMemberAccessValidator, runMemberAccessValidatorDelete } from "./validator.js";
import { getReadableItems, isContextFiltered } from "./context.js";

/**
 * the member access rules for the listeners of an extension that opts in (`member_access.enforce` in its
 * config.json): while one of its listeners runs, `shared/create`, `shared/update`, `shared/patch` and
 * `shared/delete` write as the member of the session - with the rules and validators of the member api - and
 * `cache/get-resource` and `cache/get-resource-by-key` read what the member may read. a hook called with
 * `{ as: "system" }` writes as before; its event says so (`data.as`)
 *
 * what a hook does along the way (the cascade of `on_delete`, the update a patch makes) runs as the system - only
 * the call of the listener is checked. a resource without rules stays as it is for reads - unlike the frontend
 * context, which leaves it out, as a listener may need e.g. the users of the backend - and closed for writes, as in
 * the api
 */

type Enforcement = { me: MemberAccessMe | null; extension_code: string };

/** null inside a call that runs as the system */
const storage = new AsyncLocalStorage<Enforcement | null>();

/** 
 * whether the listeners of an extension run under the member access rules 
 */
export function isExtensionEnforcing(extensionCode: string | null | undefined): boolean {
    if (!extensionCode) {
        return false;
    }
    const extension = core.cache.core.get<Extension>("extension")?.find(item => item.code === extensionCode);
    const config = extension?.config as { member_access?: { enforce?: unknown } } | null | undefined;
    return config?.member_access?.enforce === true;
}

/** 
 * runs a listener of an extension as the member of its session - `me` is null for a guest 
 */
export function runAsMember<T>(me: MemberAccessMe | null, extensionCode: string, callback: () => T): T {
    // a member - or a guest - writes no markup of their own
    return storage.run({ me, extension_code: extensionCode }, () => runUntrusted(callback));
}

/** 
 * runs a callback without the rules - what a checked hook does once it passed 
 */
export function runAsSystem<T>(callback: () => T): T {
    return storage.run(null, callback);
}

/** 
 * `utility.memberAccess.asSystem` - a callback of a listener that reads and writes past the rules, recorded as such 
 */
export async function runAsSystemRecorded<T>(callback: () => T | Promise<T>): Promise<T> {
    if (!getEnforcement()) {
        return await callback();
    }
    return await runAsSystem(() => runWithEventContext({ as: "system" }, async () => await callback()));
}

/** 
 * the member a listener runs as right now - null outside of an enforcing listener and inside a system call 
 */
export function getEnforcement(): Enforcement | null {
    return storage.getStore() ?? null;
}

/**
 * runs a hook of a listener: checked as the member, unless it asks for the system - either way the hook itself, and
 * everything it calls, runs as the system
 */
export async function runEnforced<T>(asSystem: boolean, check: (me: MemberAccessMe) => Promise<void>, callback: () => Promise<T>): Promise<T> {
    const enforcement = getEnforcement();
    if (!enforcement) {
        return await callback();
    }
    if (asSystem) {
        return await runAsSystem(() => runWithEventContext({ as: "system" }, callback));
    }
    if (!enforcement.me) {
        throw new StatusError(403, "not_signed_in", "a guest can not write");
    }
    await check(enforcement.me);
    return await runAsSystem(callback);
}

/**
 * 
 */
function getItem(resource: string, uuid: unknown): Record<string, unknown> | null {
    return (core.cache.core.get(resource as string) as unknown as Record<string, unknown>[] | null)
        ?.find(item => item.uuid === uuid) ?? null;
}

/** 
 * a value as two states of an item are compared - a relation by its uuids, a date as the json a member reads it in 
 */
function normalize(relation: boolean, value: unknown): string {
    if (relation) {
        return getReferencedUuids(value).sort().join(",");
    }
    if (value === null || value === undefined || value === "") {
        return "";
    }
    if (value instanceof Date) {
        return Number.isNaN(value.getTime()) ? "" : value.toISOString();
    }
    return typeof value === "object" ? JSON.stringify(value) : String(value);
}

/**
 * the keys of a write whose value differs from the item - an app sends what it has, also what it can not change
 */
export function getChangedKeys(resource: string, current: Record<string, unknown>, data: Record<string, unknown>): string[] {
    const relation = getRelationFields(resource);
    return Object.keys(data).filter(key => normalize(relation.has(key), data[key]) !== normalize(relation.has(key), current[key]));
}

/** 
 * what a write changes - a listener sends every field of an item, only what changes is checked. the fields and the
 * columns alike (`published`, `slug`, `created_by`), but for the uuid and what the core scripts and the database add
 * to an item (`id`, `created_at`), which no write takes from its data
 */
function getChanged(resource: string, current: Record<string, unknown> | null, data: Record<string, unknown>): string[] {
    const relation = getRelationFields(resource);
    return Object.keys(data).filter(key => key !== "uuid" && !recordInternalProperty.has(key) && !recordTimestampProperty.has(key)
        && normalize(relation.has(key), data[key]) !== normalize(relation.has(key), current?.[key]));
}

/**
 * 
 */
function assertRule(resource: string): void {
    if (!getMemberAccess(resource).rule) {
        throw new StatusError(403, "no_rule", `${resource} has no member access rules - write it with { as: "system" }`);
    }
}

/**
 * the keys a write changes are those a member may write - as in the member api. who wrote the item names the member
 * itself, or is left to hubsome
 */
function assertWritable(resource: string, changed: string[], action: "create" | "update", data: Record<string, unknown>, me: MemberAccessMe): void {
    for (const code of changed) {
        const allowed = recordIssuerProperty.has(code)
            ? data[code] === (code.endsWith("_resource") ? me.resource : me.uuid)
            : isKeyWritable(resource, code, action);
        if (!allowed) {
            throw new StatusError(403, "field_not_writable", `the field ${code} of ${resource} can not be written`);
        }
    }
}

/** 
 * the relations a write adds point at something the member may read - what was there already stays 
 */
function assertReferencesVisible(resource: string, current: Record<string, unknown> | null, data: Record<string, unknown>, changed: string[], context: MemberAccessContext): void {
    for (const [code, field] of getRelationFields(resource)) {
        if (!changed.includes(code)) {
            continue;
        }
        const before = new Set(getReferencedUuids(current?.[code]));
        for (const uuid of getReferencedUuids(data[code])) {
            if (before.has(uuid)) {
                continue;
            }
            const target = getItem(field.source_resource, uuid);
            if (!target || !evaluateAction(field.source_resource, "read", target, context)) {
                throw new StatusError(403, "reference_not_visible", `${resource}.${code} points at an item that does not exist or can not be read`);
            }
        }
    }
}

/** 
 * checks a create and returns the data as the validators completed it 
 */
export async function checkCreate(resource: string, data: Record<string, unknown>, me: MemberAccessMe): Promise<Record<string, unknown>> {
    assertRule(resource);
    if (isMemberTemplate(resource)) {
        throw new StatusError(403, "not_creatable", `${resource} can not be created by a member`);
    }
    const context = createMemberAccessContext(me);
    const changed = getChanged(resource, null, data);
    assertWritable(resource, changed, "create", data, me);
    if (!evaluateAction(resource, "create", data, context)) {
        throw new StatusError(403, "not_allowed", `this ${resource} can not be created`);
    }
    assertReferencesVisible(resource, null, data, changed, context);
    return await runMemberAccessValidator(resource, "create", me, null, data);
}

/** 
 * checks an update (all fields, as `shared/update` takes them, or a patch) and returns the data with what the validators completed 
 */
export async function checkUpdate(resource: string, uuid: unknown, data: Record<string, unknown>, me: MemberAccessMe): Promise<Record<string, unknown>> {
    assertRule(resource);
    const current = getItem(resource, uuid);
    const context = createMemberAccessContext(me);
    if (!current || !evaluateAction(resource, "read", current, context)) {
        throw new StatusError(404, "not_found", `${resource} ${String(uuid)} not found`);
    }
    if (!evaluateAction(resource, "update", current, context)) {
        throw new StatusError(403, "not_allowed", `this ${resource} can not be changed`);
    }
    const changed = getChanged(resource, current, data);
    assertWritable(resource, changed, "update", data, me);
    // as it would be afterwards - nobody moves an item to where they could not change it
    if (!evaluateAction(resource, "update", { ...toRelationUuids(resource, current), ...data }, context)) {
        throw new StatusError(403, "not_allowed", `this ${resource} can not be changed like that`);
    }
    assertReferencesVisible(resource, current, data, changed, context);
    const patch = Object.fromEntries(changed.map(code => [code, data[code]]));
    const validated = await runMemberAccessValidator(resource, "update", me, current, patch);
    return { ...data, ...validated };
}

/**
 * 
 */
export async function checkDelete(resource: string, uuid: unknown, me: MemberAccessMe): Promise<void> {
    assertRule(resource);
    if (isMemberTemplate(resource)) {
        throw new StatusError(403, "not_deletable", `${resource} can not be deleted by a member`);
    }
    const current = getItem(resource, uuid);
    const context = createMemberAccessContext(me);
    if (!current || !evaluateAction(resource, "read", current, context)) {
        throw new StatusError(404, "not_found", `${resource} ${String(uuid)} not found`);
    }
    if (!evaluateAction(resource, "delete", current, context)) {
        throw new StatusError(403, "not_allowed", `this ${resource} can not be deleted`);
    }
    await runMemberAccessValidatorDelete(resource, me, current);
}

/** 
 * what `cache/get-resource` hands an enforcing listener - the items the member reads, a resource without rules as it is 
 */
export function getEnforcedItems<T>(resource: string, items: T[] | null): T[] | null {
    const enforcement = getEnforcement();
    if (!enforcement || !items || !isContextFiltered(resource)) {
        return items;
    }
    return getReadableItems(resource, items as unknown as Record<string, unknown>[], enforcement.me) as unknown as T[];
}
