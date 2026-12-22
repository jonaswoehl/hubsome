import type { MemberAccess, MemberAccessCondition } from "@src/types/index.js";

import { permissionAction } from "@src/scripts/shared/permission.js";
import { getField } from "./validate.js";

/**
 * the rules of the resource `code` after the id of the field `from` of `resource` became `to` - in the paths that lead
 * through the field, also from other resources, and in the settings per field. left behind, a field closed to members
 * would be open to them under its new id. returns the same object when the rules do not name the field.
 * reads the relations from the cache, so it has to run before the cache knows the new id
 */
export function renameMemberAccessField<T extends MemberAccess | false>(code: string, rule: T, resource: string, from: string, to: string): T {
    if (!rule) {
        return rule;
    }
    let changed = false;
    const renamePath = function (start: string, path: string[]): string[] {
        let current: string | null = start;
        return path.map(function (part) {
            const own = current === resource && part === from;
            current = current ? getField(current, part)?.source_resource ?? null : null;
            changed ||= own;
            return own ? to : part;
        });
    };
    const walk = function (condition: MemberAccessCondition): MemberAccessCondition {
        if (typeof condition === "boolean") {
            return condition;
        }
        if ("and" in condition) {
            return { and: condition.and.map(walk) };
        }
        if ("or" in condition) {
            return { or: condition.or.map(walk) };
        }
        if ("not" in condition) {
            return { not: walk(condition.not) };
        }
        if ("referenced_by" in condition) {
            const { resource: start, path } = condition.referenced_by;
            return { referenced_by: { resource: start, path: renamePath(start, path) } };
        }
        return "path" in condition ? { ...condition, path: renamePath(code, condition.path) } : condition;
    };
    const renamed: MemberAccess = { ...rule };
    for (const action of permissionAction) {
        const condition = rule[action];
        if (condition !== undefined) {
            renamed[action] = walk(condition);
        }
    }
    if (code === resource && rule.field && from in rule.field) {
        changed = true;
        renamed.field = Object.fromEntries(Object.entries(rule.field).map(([key, value]) => [key === from ? to : key, value]));
    }
    return changed ? renamed as T : rule;
}
