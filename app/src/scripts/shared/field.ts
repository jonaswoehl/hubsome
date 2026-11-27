import type { ResourceFieldUpdate } from "@src/types/index.js";

import { recordMetaProperty } from "../hook/utility/filter-internal-property.js";
const fieldDefault = [
    ...recordMetaProperty,
    "uuid",
    "code",
    "config",
    "data"
];

export function validate(name: string): void {
    if (!name) {
        throw "no identifier provided";
    }
    if (fieldDefault.includes(name)) {
        throw "identifier is reserved";
    }
    if (name.startsWith("_")) {
        throw "only internal fields may start with _"
    }
    if (/\s/gm.test(name)) {
        throw "field may not include whitespaces"
    }
}

/**
 * the values of the custom fields of an item for its copy, e.g. for the duplicate listeners: `item.field` holds the
 * definitions of the fields (see markField), their values lie on the item under their codes. a relation to one item is
 * held resolved, so it is written back as its uuid (a relation to many is passed on as it is). unique fields and empty
 * values are left out - the copy starts empty there, and a field made required later does not refuse it
 */
export function getCopyValues(
    item: { field?: { code: string; unique?: boolean; type?: string }[] | null; [code: string]: any }
): ResourceFieldUpdate[] | null {
    const values: ResourceFieldUpdate[] = [];
    for (const { code, unique, type } of item.field ?? []) {
        if (unique || !(code in item)) {
            continue;
        }
        const value = type === "select" && item[code] && typeof item[code] === "object"
            ? item[code].uuid ?? null
            : item[code];
        if (value === null || value === undefined) {
            continue;
        }
        values.push({ code, value });
    }
    return values.length > 0 ? values : null;
}
