import getByOwner from "./get-by-owner.js";
import create from "./create.js";
const hook = {
    "cart/create": create,
    "cart/get-by-owner": getByOwner
}

export default async function (resource, resourceUuid) {
    const cartExisting = await hook["cart/get-by-owner"](resource, resourceUuid);
    if (cartExisting) {
        return cartExisting
    }
    return await hook["cart/create"](resource, resourceUuid);
}