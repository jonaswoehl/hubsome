import * as database from "../../database/index.js";

export default async function(cartUuid) {
    try {
        const cartData = await database.cart.data.get(cartUuid);
        return cartData
    } catch(error) {
        throw error
    }
}