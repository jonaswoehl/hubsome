import type { IdentifierCheckOptions, IdentifierProblem, IdentifierRule } from "@src/types/index.js";

import { isReserved as isFieldReserved } from "@src/scripts/shared/field.js";
import core from "@src/scripts/core/index.js";

/**
 * the rules of an id (the `code` of an item, e.g. of a role or a template) - the one place they are defined: the
 * hooks enforce them through `assert`, the partial `input/id` shows them while typing through `check` (see the
 * listener `shared/identifier/validate`)
 */
const ruleDefault: IdentifierRule = {
    pattern: /^[a-z0-9][a-z0-9_-]*$/,
    max: 255,
    hint: "Only lowercase letters, digits, _ and - are allowed, starting with a letter or a digit.",
    unique: true
};

/** an id that templates use as a name (e.g. a partial, a global or a field) - a hyphen would break it there */
const ruleName: IdentifierRule = {
    pattern: /^[a-z][a-z0-9_]*$/,
    max: 255,
    hint: "Only lowercase letters, digits and _ are allowed, starting with a letter.",
    unique: true
};

/**
 * the rule of the id per resource - a resource that is not listed gets `ruleDefault`
 */
const ruleByResource: Record<string, IdentifierRule> = {
    // names the table, the media directory and the api path
    resource: {
        pattern: /^[a-z][a-z0-9_-]*$/,
        max: 50,
        hint: "Only lowercase letters, digits, _ and - are allowed, starting with a letter.",
        unique: true
    },
    template: ruleName,
    global: ruleName,
    // names the column of the table of its resource
    field: { ...ruleName, unique: "resource" }
};

export function getRule(resource: string): IdentifierRule {
    return ruleByResource[resource] ?? ruleDefault;
}

/**
 * the first problem of an id of the resource - null if it is fine
 */
export function check(resource: string, identifier: unknown, options: IdentifierCheckOptions = {}): IdentifierProblem | null {
    const rule = getRule(resource);
    if (typeof identifier === "string" && (options.allow?.includes(identifier) || identifier === getCurrent(resource, options.uuid))) {
        return null;
    }
    if (typeof identifier !== "string" || identifier === "") {
        return { message: "Enter an ID." };
    }
    if (/\s/.test(identifier)) {
        return { message: "The ID may not contain spaces." };
    }
    if (identifier.length > rule.max) {
        return { message: "The ID may have at most {max} characters.", value: { max: rule.max } };
    }
    if (!rule.pattern.test(identifier)) {
        return { message: rule.hint };
    }
    if (resource === "field" && isFieldReserved(identifier)) {
        return { message: "The ID {code} is reserved.", value: { code: identifier } };
    }
    if (options.unique !== false && isTaken(resource, identifier, rule, options)) {
        return { message: "The ID {code} is already taken.", value: { code: identifier } };
    }
    return null;
}

/**
 * throws the problem of an id of the resource (in english, see `check`) - for the hooks
 */
export function assert(resource: string, identifier: unknown, options: IdentifierCheckOptions = {}): void {
    const problem = check(resource, identifier, options);
    if (problem) {
        throw `invalid ${resource} id ${String(identifier)}: ${format(problem)}`;
    }
}

/**
 * the message of a problem with its placeholders filled - untranslated
 */
export function format(problem: IdentifierProblem): string {
    return problem.message.replace(/\{(\w+)\}/g, (match, key: string) => String(problem.value?.[key] ?? match));
}

/**
 * the id the item has now - null for an item that is not (yet) in the cache
 */
function getCurrent(resource: string, uuid?: string | null): string | null {
    if (!uuid) {
        return null;
    }
    const item = lookUp(resource, "uuid", uuid);
    return typeof item?.code === "string" ? item.code : null;
}

/**
 * whether another item of the resource has the id already - a resource the cache does not hold is left to the
 * constraints of the database
 */
function isTaken(resource: string, identifier: string, rule: IdentifierRule, options: IdentifierCheckOptions): boolean {
    if (!rule.unique) {
        return false;
    }
    const scopeKey = typeof rule.unique === "string" ? rule.unique : null;
    if (scopeKey && (options.scope?.[scopeKey] === undefined || options.scope?.[scopeKey] === null)) {
        return false;
    }
    let items: Record<string, unknown>[];
    try {
        const cached = core.cache.core.get<Record<string, unknown>>(resource);
        items = Array.isArray(cached) ? cached : [];
    } catch (error) {
        return false;
    }
    return items.some(item =>
        item.code === identifier &&
        (!options.uuid || item.uuid !== options.uuid) &&
        (!scopeKey || item[scopeKey] === options.scope?.[scopeKey])
    );
}

function lookUp(resource: string, key: string, value: string): Record<string, unknown> | null {
    try {
        return core.cache.core.findResourceByKey<Record<string, unknown>>(resource, key, value);
    } catch (error) {
        return null;
    }
}
