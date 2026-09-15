import type {
    FieldRaw,
    ResourceIdentifier,
    ResourceFieldUpdate
} from "@src/types/index.js";

import database from "@src/scripts/database/index.js";

/**
 * a value counts as "given" if it is present at all - `false`/`0` are valid values (e.g. an unchecked `boolean` field) and must not be treated as missing
 */
function hasFieldValue(value: unknown): boolean {
    if (value === undefined || value === null) {
        return false;
    }
    if (typeof value === "string" && value.trim() === "") {
        return false;
    }
    if (Array.isArray(value) && value.length === 0) {
        return false;
    }
    return true;
}

/**
 * only validates fields that are actually part of the submission
 */
function assertRequiredFieldsPresent(
    fieldResource: FieldRaw[] | null,
    fields: ResourceFieldUpdate[]
): void {
    if (!fieldResource) {
        return;
    }
    for (const item of fieldResource) {
        if (!item.required) {
            continue;
        }
        const match = fields.find(function (field) {
            return field.code === item.code;
        });
        if (match && !hasFieldValue(match.value)) {
            throw `field "${item.name}" (${item.code}) is required and must have a value`;
        }
    }
}

/**
 * extracts the field codes and values from a resource dataset
 */
export default async function (
    resource: ResourceIdentifier,
    resourceData: {
        [x: string]: any;
        field?: ResourceFieldUpdate[] | null;
    }
): Promise<ResourceFieldUpdate[] | null> {
    const fieldResource = await database.field.all.getByResource(resource);
    if (resourceData.field) {
        assertRequiredFieldsPresent(fieldResource, resourceData.field);
        return resourceData.field;
    }
    if (!fieldResource) {
        return null;
    }
    const fields: ResourceFieldUpdate[] = [];
    for (const item of fieldResource) {
        if (item.code in resourceData === false) {
            continue;
        }
        const value = resourceData[item.code];
        if (item.required && !hasFieldValue(value)) {
            throw `field "${item.name}" (${item.code}) is required and must have a value`;
        }
        fields.push({
            code: item.code,
            value
        });
    }
    return fields.length > 0 ? fields : null;
}
