import * as database from "../../database/index.js";
/**
 * extracts the field codes and values from a resource dataset
 * @param {import("@hubsome/types").ResourceIdentifier} resource
 * @param {object} resourceData
 * @returns {Promise<{code:string,value:any}[]|null>}
 */
export default async function (resource, resourceData) {
    const fieldResource = await database.field.all.getByResource(resource);
    if (!fieldResource) {
        return null;
    }
    const fields = [];
    for (const item of fieldResource) {
        const inFieldArray = resourceData.field?.some(function(item) {
            return item.code === item.code
        });
        if (!resourceData[item.code] && !inFieldArray) {
            continue;
        }
        fields.push({
            code: item.code,
            value: inFieldArray ? resourceData.field.find(function(fieldItem) {
                return fieldItem.code === item.code
            }) : resourceData[item.code]
        });
    }
    return fields.length > 0 ? fields : null;
}
