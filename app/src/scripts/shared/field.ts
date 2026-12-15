import type { ResourceFieldUpdate } from "@src/types/index.js";

import { recordMetaProperty, recordTimestampProperty } from "../hook/utility/filter-internal-property.js";
const fieldDefault = [
    ...recordMetaProperty,
    "uuid",
    "code",
    "config",
    "data",
    ...recordTimestampProperty,
    // holds the definitions of the fields on an item (see markField)
    "field"
];

/**
 * whether the id of a field is taken by a column every item has - the rest of the rules of the id are those of
 * shared/identifier
 */
export function isReserved(name: string): boolean {
    return fieldDefault.includes(name);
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
