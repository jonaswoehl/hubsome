import getByOwner from "./get-by-owner.js";
import create from "./create.js";
const hook = {
    "cart/create": create,
    "cart/get-by-owner": getByOwner
}

export default async function (resource, resourceUuid, identifier) {
    const cartExisting = await hook["cart/get-by-owner"](resource, resourceUuid, identifier);
    if (cartExisting) {
        return cartExisting
    }
    const cartData = {
        resource,
        resource_uuid: resourceUuid,
        identifier
    }
    return await hook["cart/create"](cartData);
}