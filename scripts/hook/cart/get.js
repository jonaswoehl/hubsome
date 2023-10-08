import { get } from "../../database/cart/data.js";
const database = {
    cart: {
        data: {
            get
        }
    }
}

export default async function(cartUuid) {
    try {
        const cartData = await database.cart.data.get(cartUuid);
        return cartData
    } catch(error) {
        throw error
    }
}