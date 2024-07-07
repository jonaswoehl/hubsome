import { getByResource } from "../../database/cart/data.js";
const database = {
    cart: {
        data: {
            getByResource
        }
    }
}

export default async function(resource, resourceUuid, identifier) {
    try {
        const cartData = await database.cart.data.getByResource(resource, resourceUuid, identifier);
        return cartData
    } catch(error) {
        throw error
    }
}