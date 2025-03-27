import { getByResource } from "../../database/field/all.js";

/**
 * extracts the field codes and values from a resource dataset
 * @param {import("@hubsome/types").ResourceIdentifier} resource
 * @param {object} resourceData
 * @returns {Promise<{code:string,value:any}[]|null>}
 */
export default async function (resource, resourceData) {
    const fieldResource = await getByResource(resource);
    if (!fieldResource) {
        return null;
    }
    const fields = [];
    for (const item of fieldResource) {
        if (!resourceData[item.code]) {
            continue;
        }
        fields.push({
            code: item.code,
            value: resourceData[item.code]
        });
    }
    return fields.length > 0 ? fields : null;
}
