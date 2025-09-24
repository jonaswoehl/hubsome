import type { ResourceIdentifier } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";

/**
 * check wether or not a requested property name is already used on the requested resource
 */
export default async function (
    resource: ResourceIdentifier,
    name: string
): Promise<boolean> {
    const resourceField = await database.field.all.getByResource(resource);
    const isField =
        resourceField?.some(function (item) {
            return item.code === name;
        }) ?? false;
    return isField;
}
