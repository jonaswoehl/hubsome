import { get } from "../../database/cart/data.js";
const database = {
    cart: {
        data: {
            get
        }
    }
};

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} cartUuid
 * @returns {Promise<import("@hubsome/types").Cart>}
 */
export default async function (cartUuid) {
    try {
        const cartData = await database.cart.data.get(cartUuid);
        return cartData;
    } catch (error) {
        throw error;
    }
}
