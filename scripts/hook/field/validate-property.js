import { getByResource } from "../../database/field/all.js";

/**
 * check wether or not a requested property name is already used on the requested resource
 * @param {import("@hubsome/types").ResourceIdentifier} resource
 * @param {string} name
 * @returns {Promise<boolean>} indicator if property is in use or not
 */
export default async function (resource, name) {
    const resourceField = await getByResource(resource);
    const isField = resourceField?.some(function (item) {
        return item.code === name;
    });
    return isField;
}
