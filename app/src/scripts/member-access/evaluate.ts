import type {
    Field,
    MemberAccessAction,
    MemberAccessCondition,
    MemberAccessValue,
    Policy,
    ResourceReader,
    ResourceBase
} from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import hook from "@src/scripts/hook/index.js";

import { checkMemberAccess, getField } from "./validate.js";
import { getMemberAccess } from "./rules.js";
import { isVisibleTo } from "@src/scripts/shared/visibility.js";

/**
 * evaluates member access rules on items - the cached ones (relations resolved to objects) as well as data a member
 * sends (relations as uuids): a path follows relation fields either way, looking a uuid up in the cache where the
 * cache did not resolve it (deeper than it resolves, or data not stored yet)
 */

/** the member a request is made for - `resource` is `member` or a custom resource on the member template */
export type MemberAccessMe = { resource: string; uuid: string };

/** what one evaluation keeps between its conditions - one per request is enough */
export type MemberAccessContext = {
    /** null for a guest - every condition on `me` fails, `true` still holds */
    me: MemberAccessMe | null;
    /** the uuids of the items of a resource that readable items of another one point at, see `referenced_by` */
    referenced: Map<string, Set<string>>;
    /** the rules being evaluated right now - one that leads back to itself does not hold */
    stack: Set<string>;
    /** the rules with a broken path - checked once, they never hold */
    broken: Map<string, boolean>;
    /** the stored item of `me`, looked up once - what a resource of hubsome checks its visibility with */
    reader?: ResourceReader;
};

/**
 * 
 */
export function createMemberAccessContext(me: MemberAccessMe | null): MemberAccessContext {
    return { 
        me, 
        referenced: new Map(), 
        stack: new Set(), 
        broken: new Map() 
    };
}

type Terminal = { value: unknown; resource: string | null };

/**
 * 
 */
function isRelation(field: Field | null): field is Field & { source_resource: string } {
    return Boolean(field && (field.type === "select" || field.type === "multi_select") && field.source_resource);
}

/**
 * 
 */
function toList(raw: unknown): unknown[] {
    if (Array.isArray(raw)) {
        return raw;
    }
    if (raw === null || raw === undefined || raw === "") {
        return [];
    }
    return [raw];
}

/**
 * 
 */
function uuidOf(value: unknown): string | null {
    if (typeof value === "string") {
        return value;
    }
    if (value && typeof value === "object" && typeof (value as { uuid?: unknown }).uuid === "string") {
        return (value as { uuid: string }).uuid;
    }
    return null;
}

/**
 * 
 */
function lookup(resource: string, uuid: string): Record<string, unknown> | null {
    return (core.cache.core.get(resource as string) as unknown as Record<string, unknown>[] | null)
        ?.find(item => item.uuid === uuid) ?? null;
}

/** 
 * the values at the end of a path, each with the resource it points at if it is a relation 
 */
function resolve(resource: string, item: Record<string, unknown>, path: string[]): Terminal[] {
    let current: { node: Record<string, unknown>; resource: string }[] = [{ node: item, resource }];
    const terminal: Terminal[] = [];
    for (const [index, part] of path.entries()) {
        const last = index === path.length - 1;
        const next: typeof current = [];
        for (const { node, resource: nodeResource } of current) {
            const field = getField(nodeResource, part);
            const raw = node[part];
            if (last) {
                if (isRelation(field)) {
                    for (const target of toList(raw)) {
                        terminal.push({ value: uuidOf(target), resource: field.source_resource });
                    }
                } else if (part === "uuid") {
                    terminal.push({ value: node.uuid ?? null, resource: nodeResource });
                } else {
                    for (const value of Array.isArray(raw) ? raw : [raw ?? null]) {
                        terminal.push({ value, resource: null });
                    }
                }
                continue;
            }
            if (!isRelation(field)) {
                continue;
            }
            for (const target of toList(raw)) {
                const object = typeof target === "string"
                    ? lookup(field.source_resource, target)
                    : (target && typeof target === "object" ? target as Record<string, unknown> : null);
                if (object) {
                    next.push({ node: object, resource: field.source_resource });
                }
            }
        }
        current = next;
    }
    return terminal;
}

/**
 * 
 */
function matches(terminal: Terminal, value: MemberAccessValue, me: MemberAccessMe | null): boolean {
    if (value && typeof value === "object") {
        if (!me) {
            return false;
        }
        // a relation must point at the resource of the member - a plain column that holds a uuid (e.g. `created_by`)
        // has no resource to check, its uuid has to match
        return (terminal.resource === null || terminal.resource === me.resource) && terminal.value === me.uuid;
    }
    return terminal.value === value || (value === null && terminal.value === undefined);
}

/**
 * 
 */
function evaluateCondition(
    condition: MemberAccessCondition | undefined,
    resource: string,
    item: Record<string, unknown>,
    context: MemberAccessContext
): boolean {
    if (condition === undefined) {
        return false;
    }
    if (typeof condition === "boolean") {
        return condition;
    }
    if ("and" in condition) {
        return condition.and.every(part => evaluateCondition(part, resource, item, context));
    }
    if ("or" in condition) {
        return condition.or.some(part => evaluateCondition(part, resource, item, context));
    }
    if ("not" in condition) {
        return !evaluateCondition(condition.not, resource, item, context);
    }
    if ("ref" in condition) {
        return evaluateAction(resource, condition.ref, item, context);
    }
    if ("me_resource" in condition) {
        return context.me?.resource === condition.me_resource;
    }
    if ("policy" in condition) {
        if (!context.me) {
            return false;
        }
        const policy = core.cache.core.get<Policy>("policy")?.find(entry => entry.code === condition.policy && entry.active);
        const me = lookup(context.me.resource, context.me.uuid);
        if (!policy || !me) {
            return false;
        }
        return hook["policy/verify"]({ policy: [policy] } as unknown as ResourceBase, me as never, context.me.resource);
    }
    if ("referenced_by" in condition) {
        const { resource: source, path } = condition.referenced_by;
        const key = `${source}|${path.join(".")}|${resource}`;
        let referenced = context.referenced.get(key);
        if (!referenced) {
            referenced = new Set();
            // set before it is filled - a rule of the source that leads back here finds it empty, not in a loop
            context.referenced.set(key, referenced);
            const sourceItems = (core.cache.core.get(source as string) as unknown as Record<string, unknown>[] | null) ?? [];
            for (const sourceItem of sourceItems) {
                if (!evaluateAction(source, "read", sourceItem, context)) {
                    continue;
                }
                for (const terminal of resolve(source, sourceItem, path)) {
                    if (terminal.resource === resource && typeof terminal.value === "string") {
                        referenced.add(terminal.value);
                    }
                }
            }
        }
        return typeof item.uuid === "string" && referenced.has(item.uuid);
    }
    const terminal = resolve(resource, item, condition.path);
    const values = terminal.length > 0 ? terminal : [{ value: null, resource: null }];
    if ("equals" in condition) {
        return values.some(entry => matches(entry, condition.equals, context.me));
    }
    if ("not_equals" in condition) {
        return !values.some(entry => matches(entry, condition.not_equals, context.me));
    }
    if ("contains" in condition) {
        return terminal.some(entry => matches(entry, condition.contains, context.me));
    }
    if ("in" in condition) {
        return values.some(entry => condition.in.some(value => matches(entry, value, context.me)));
    }
    return false;
}

/** 
 * whether the member may take an action on an item of a resource 
 */
export function evaluateAction(
    resource: string,
    action: MemberAccessAction,
    item: Record<string, unknown>,
    context: MemberAccessContext
): boolean {
    const { rule } = getMemberAccess(resource);
    if (!rule) {
        return false;
    }
    let broken = context.broken.get(resource);
    if (broken === undefined) {
        const problem = checkMemberAccess(resource, rule);
        broken = problem.length > 0;
        if (broken) {
            console.warn(`the member access of ${resource} stays closed, its rules are broken: ${problem.join("; ")}`);
        }
        context.broken.set(resource, broken);
    }
    if (broken) {
        return false;
    }
    // a resource of hubsome shows a member no more than it shows them in the frontend, whatever the rules say - but for
    // an item to create, which nobody is shown yet, and for one the member created (e.g. an inactive article as a draft):
    // there only the rule decides
    if (action !== "create" && !isOwnItem(item, context) && !isVisibleTo(resource, item, getReader(context))) {
        return false;
    }
    const key = `${resource}:${action}:${String(item.uuid ?? "")}`;
    if (context.stack.has(key)) {
        return false;
    }
    context.stack.add(key);
    try {
        return evaluateCondition(rule[action], resource, item, context);
    } finally {
        context.stack.delete(key);
    }
}

/**
 * 
 */
/** 
 * whether the member of the context created the item - `created_by` holds their uuid 
 */
function isOwnItem(item: Record<string, unknown>, context: MemberAccessContext): boolean {
    return Boolean(context.me && item.created_by === context.me.uuid);
}

function getReader(context: MemberAccessContext): ResourceReader {
    if (context.reader === undefined) {
        const me = context.me;
        const item = me ? core.cache.core.findResourceByKey<Record<string, unknown> & { uuid: string }>(me.resource, "uuid", me.uuid) : null;
        context.reader = me && item ? { item, resource: me.resource } : null;
    }
    return context.reader;
}

/** 
 * the items of a resource the member may read 
 */
export function filterReadable<T extends Record<string, unknown>>(resource: string, items: T[], context: MemberAccessContext): T[] {
    return items.filter(item => evaluateAction(resource, "read", item, context));
}
