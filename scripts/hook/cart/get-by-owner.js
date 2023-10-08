import { getByResource } from "../../database/cart/data.js";
const database = {
    cart: {
        data: {
            getByResource
        }
    }
}

export default async function(resource, resourceUuid) {
    try {
        const cartData = await database.cart.data.getByResource(resource, resourceUuid);
        return cartData
    } catch(error) {
        throw error
    }
}