import { getByResource } from "../../database/field/all.js";

export default async function (resource, name) {
    const resourceField = await getByResource(resource);
    const isField = resourceField?.some(function(item) {
        return item.code === name
    })
    return isField
}