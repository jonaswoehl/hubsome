import type { Field, MemberAccess, MemberAccessCondition, MemberAccessValue, Resource } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import database, { getDatabaseModule } from "@src/scripts/database/index.js";
import { isPermissionAction, permissionAction } from "@src/scripts/shared/permission.js";
import { isMemberTemplate } from "@src/scripts/session/member-template.js";
import { isMemberAccessResource, memberFieldSecret } from "./rules.js";

/**
 * the checks of member access rules: the shape (on `resource/initialize`, a wrong one stops it) and the paths
 * against the fields (once every resource exists - shown in the backend, and an action whose rule has a broken
 * path stays closed)
 */

/**
 * 
 */
function isValue(value: unknown): value is MemberAccessValue {
    if (value === null || ["string", "number", "boolean"].includes(typeof value)) {
        return true;
    }
    return typeof value === "object" && (value as { me?: unknown }).me === true && Object.keys(value as object).length === 1;
}

/**
 * 
 */
function isPath(value: unknown): value is string[] {
    return Array.isArray(value) && value.length > 0 && value.every(item => typeof item === "string" && /^[a-z0-9_]+$/.test(item));
}

/** 
 * throws for a condition that is not of a shape hubsome knows 
 */
export function assertConditionShape(condition: unknown, where: string): asserts condition is MemberAccessCondition {
    if (typeof condition === "boolean") {
        return;
    }
    if (typeof condition !== "object" || condition === null || Array.isArray(condition)) {
        throw `${where}: a condition is an object or true/false`;
    }
    const keys = Object.keys(condition);
    const value = condition as Record<string, unknown>;
    if (keys.length === 1 && (keys[0] === "and" || keys[0] === "or")) {
        const list = value[keys[0]];
        if (!Array.isArray(list) || list.length === 0) {
            throw `${where}: "${keys[0]}" takes a list of conditions`;
        }
        list.forEach((item, index) => assertConditionShape(item, `${where}.${keys[0]}[${index}]`));
        return;
    }
    if (keys.length === 1 && keys[0] === "not") {
        assertConditionShape(value.not, `${where}.not`);
        return;
    }
    if (keys.length === 1 && keys[0] === "ref") {
        if (!isPermissionAction(value.ref)) {
            throw `${where}: "ref" names an action - ${permissionAction.join(", ")}`;
        }
        return;
    }
    if (keys.length === 1 && (keys[0] === "policy" || keys[0] === "me_resource")) {
        if (typeof value[keys[0]] !== "string" || !value[keys[0]]) {
            throw `${where}: "${keys[0]}" takes a code`;
        }
        return;
    }
    if (keys.length === 1 && keys[0] === "referenced_by") {
        const reference = value.referenced_by as { resource?: unknown; path?: unknown } | null;
        if (!reference || typeof reference.resource !== "string" || !isPath(reference.path)) {
            throw `${where}: "referenced_by" takes { resource, path }`;
        }
        return;
    }
    if (keys.length === 2 && keys.includes("path")) {
        if (!isPath(value.path)) {
            throw `${where}: "path" is a list of field codes`;
        }
        const operator = keys.find(item => item !== "path");
        switch (operator) {
            case "equals":
            case "not_equals":
            case "contains":
                if (!isValue(value[operator])) {
                    throw `${where}: "${operator}" compares with a string, number, boolean, null or { me: true }`;
                }
                return;
            case "in":
                if (!Array.isArray(value.in) || !value.in.every(isValue)) {
                    throw `${where}: "in" takes a list of values`;
                }
                return;
        }
    }
    throw `${where}: unknown condition ${JSON.stringify(condition)}`;
}

/** 
 * throws for rules that are not of a shape hubsome knows - `false` closes the resource on purpose 
 */
export function assertMemberAccessShape(rule: unknown, code: string): asserts rule is MemberAccess | false | null {
    if (rule === false || rule === null) {
        return;
    }
    if (typeof rule !== "object" || Array.isArray(rule)) {
        throw `member_access of ${code}: rules are an object, false or null`;
    }
    for (const [key, value] of Object.entries(rule)) {
        if (isPermissionAction(key)) {
            assertConditionShape(value, `member_access of ${code}.${key}`);
            continue;
        }
        if (key === "field_default") {
            if (!isFieldRule(value)) {
                throw `member_access of ${code}.field_default: { read?, create?, update? } of booleans`;
            }
            continue;
        }
        if (key === "field") {
            if (typeof value !== "object" || value === null) {
                throw `member_access of ${code}.field: an object of field codes`;
            }
            for (const [field, setting] of Object.entries(value)) {
                if (!isFieldRule(setting)) {
                    throw `member_access of ${code}.field.${field}: { read?, create?, update? } of booleans`;
                }
            }
            continue;
        }
        throw `member_access of ${code}: unknown key ${key}`;
    }
    // a ref in a circle could never be decided
    for (const action of permissionAction) {
        const seen = new Set<string>([action]);
        let current = (rule as MemberAccess)[action];
        while (current && typeof current === "object" && "ref" in current) {
            if (seen.has(current.ref)) {
                throw `member_access of ${code}.${action}: "ref" in a circle`;
            }
            seen.add(current.ref);
            current = (rule as MemberAccess)[current.ref];
        }
    }
}

/** 
 * the field of a resource with this code - from the cache 
 */
export function getField(resource: string, code: string): Field | null {
    return core.cache.core.get<Field>("field")?.find(item => item.resource === resource && item.code === code) ?? null;
}

/**
 * the columns of the table of a resource a path may end at - the schema of a resource of hubsome
 * (`database/<code>/setup.ts`), of the template of a custom one. never `id`: members never get it (see item.ts), and
 * it differs from instance to instance, where the uuid does not. never the secrets of a member either, which a
 * condition could otherwise feel out without reading them
 */
function getColumnCodes(resource: string): string[] {
    const definition = core.cache.core.get<Resource>("resource")?.find(item => item.code === resource);
    const column = definition
        ? database[definition.template].setup.column
        : getDatabaseModule(resource)?.setup?.column;
    return Object.keys(column ?? {}).filter(code =>
        code !== "id" && !(isMemberTemplate(resource) && memberFieldSecret.includes(code))
    );
}

/**
 * the problems of the paths of a rule - every part but the last a relation field leading on, `contains` on a list.
 * an empty list means the rule is fine
 */
export function checkMemberAccess(code: string, rule: MemberAccess | false | null): string[] {
    const problem: string[] = [];
    if (!rule) {
        return problem;
    }
    const checkPath = function (start: string, path: string[], where: string, list: boolean) {
        let resource = start;
        let isList = false;
        for (const [index, part] of path.entries()) {
            const field = getField(resource, part);
            const last = index === path.length - 1;
            if (!field) {
                if (last && getColumnCodes(resource).includes(part)) {
                    return;
                }
                problem.push(`${where}: ${resource} has no field ${part}`);
                return;
            }
            if (field.type === "multi_select") {
                isList = true;
            }
            if (last) {
                break;
            }
            if ((field.type !== "select" && field.type !== "multi_select") || !field.source_resource) {
                problem.push(`${where}: ${resource}.${part} is no relation, the path can not go on`);
                return;
            }
            resource = field.source_resource;
        }
        if (list && !isList) {
            problem.push(`${where}: "contains" needs a list field (a relation to many)`);
        }
    };
    const walk = function (condition: MemberAccessCondition | undefined, where: string) {
        if (condition === undefined || typeof condition === "boolean") {
            return;
        }
        if ("and" in condition) condition.and.forEach((item, index) => walk(item, `${where}.and[${index}]`));
        else if ("or" in condition) condition.or.forEach((item, index) => walk(item, `${where}.or[${index}]`));
        else if ("not" in condition) walk(condition.not, `${where}.not`);
        else if ("policy" in condition) {
            if (!core.cache.core.get<{ code: string }>("policy")?.some(item => item.code === condition.policy)) {
                problem.push(`${where}: there is no policy ${condition.policy}`);
            }
        } else if ("referenced_by" in condition) {
            const { resource, path } = condition.referenced_by;
            if (!isMemberAccessResource(resource)) {
                problem.push(`${where}: there is no resource ${resource}`);
                return;
            }
            checkPath(resource, path, where, false);
        } else if ("path" in condition) {
            checkPath(code, condition.path, where, "contains" in condition);
        }
    };
    for (const action of permissionAction) {
        walk(rule[action], action);
    }
    return problem;
}

/** 
 * a rule of a field - see `MemberAccessFieldRule` 
 */
function isFieldRule(value: unknown): boolean {
    return typeof value === "object" && value !== null && !Array.isArray(value)
        && Object.entries(value).every(([key, item]) => ["read", "create", "update"].includes(key) && typeof item === "boolean");
}
