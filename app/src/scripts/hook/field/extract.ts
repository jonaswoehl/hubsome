import type {
    ResourceIdentifier,
    ResourceFieldUpdate
} from "@src/types/index.js";

import database from "@src/scripts/database/index.js";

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
    if (resourceData.field) {
        return resourceData.field
    }
    const fieldResource = await database.field.all.getByResource(resource);
    if (!fieldResource) {
        return null;
    }
    const fields: ResourceFieldUpdate[] = [];
    for (const item of fieldResource) {
        if (item.code in resourceData === false) {
            continue;
        }
        fields.push({
            code: item.code,
            value: resourceData[item.code]
        });
    }
    return fields.length > 0 ? fields : null;
}
