import { findFilterOperand } from "@src/scripts/shared/filter.js";
import type { API, APIConfigResourceProperty } from "@src/types/index.js";

/** the resource a field of a resource leads to (a relation), null for none - see `getField` of member-access/validate.ts */
export type FieldSource = (resource: string, code: string) => string | null;

/** 
 * the parts of a path that start at `start`, with the field `from` of `resource` named `to` 
 */
function renamePath(path: string[], start: string, resource: string, from: string, to: string, getSource: FieldSource): string[] {
    let current: string | null = start;
    return path.map(function (part) {
        const own = current === resource && part === from;
        current = current ? getSource(current, part) : null;
        return own ? to : part;
    });
}

/** 
 * one condition of a filter query (`SOME(tag.name:news)`, `TYPE_date(created_at)>:…`) - its key only, never its value 
 */
function renameCondition(condition: string, start: string, resource: string, from: string, to: string, getSource: FieldSource): string {
    const lead = /^\s*/.exec(condition)?.[0] ?? "";
    const method = /^(?!TYPE_)[A-Z][^(]*\(/.exec(condition.slice(lead.length))?.[0] ?? "";
    const rest = condition.slice(lead.length + method.length);
    const index = findFilterOperand(rest)?.index;
    if (index === undefined) {
        return condition;
    }
    const key = rest.slice(0, index);
    const typed = /^(TYPE_[^(]*\()(.*)(\))$/.exec(key);
    const path = typed ? typed[2]! : key;
    const renamed = renamePath(path.split("."), start, resource, from, to, getSource).join(".");
    if (renamed === path) {
        return condition;
    }
    return lead + method + (typed ? `${typed[1]}${renamed}${typed[3]}` : renamed) + rest.slice(index);
}

/**
 * a filter query of the items of `start` after the field `from` of `resource` became `to` - in the keys of its
 * conditions, also in a path through a relation (`author.salary`), never in a value. the conditions are split as
 * `filterByQuery` splits them
 */
export function renameApiFilterQuery(query: string, start: string, resource: string, from: string, to: string, getSource: FieldSource): string {
    return query
        .split(/(,)(?=[^,].*:)/)
        .map((part, index) => (index % 2 === 1 ? part : renameCondition(part, start, resource, from, to, getSource)))
        .join("");
}

function renameKey(key: string[] | null, from: string, to: string, replace: boolean): string[] | null {
    if (!key?.includes(from)) {
        return key;
    }
    const renamed = replace ? key.map(item => (item === from ? to : item)) : [...key, to];
    return [...new Set(renamed)];
}

/**
 * the settings of an api key after the field `from` of `resource` became `to`: the filter queries, and the fields of the
 * resource itself under their new id. a list of fields left out elsewhere (the global one, that of another resource)
 * leaves out the new id as well - it may name a property of the same name of another resource, so the old one stays. a
 * list of the only fields kept elsewhere is not changed, it would keep a property of the new name of another resource.
 * returns the same object when nothing names the field
 */
export function renameApiConfigField(config: API["config"], resource: string, from: string, to: string, getSource: FieldSource): API["config"] {
    let changed = false;
    const renameProperty = function <T extends { mode: APIConfigResourceProperty["mode"]; key: string[] | null }>(property: T, own: boolean): T {
        if (!own && property.mode === "include") {
            return property;
        }
        const key = renameKey(property.key, from, to, own);
        if (key === property.key) {
            return property;
        }
        changed = true;
        return { ...property, key };
    };
    const renamed: API["config"] = {
        ...config,
        property: config.property ? renameProperty(config.property, false) : config.property,
        resource: Object.fromEntries(Object.entries(config.resource ?? {}).map(function ([code, item]) {
            const property = item.property ? renameProperty(item.property, code === resource) : item.property;
            const query = item.filter?.query ? renameApiFilterQuery(item.filter.query, code, resource, from, to, getSource) : item.filter?.query;
            if (query !== item.filter?.query) {
                changed = true;
            }
            return [code, property === item.property && query === item.filter?.query ? item : { ...item, property, filter: { ...item.filter, query: query ?? null } }];
        }))
    };
    return changed ? renamed : config;
}
