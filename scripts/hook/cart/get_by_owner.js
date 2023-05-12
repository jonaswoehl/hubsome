import * as database from "../../database/index.js";

export default async function(resource, resourceUuid) {
    try {
        const cartData = await database.cart.data.getByResource(resource, resourceUuid);
        return cartData
    } catch(error) {
        throw error
    }
}