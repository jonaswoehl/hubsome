import { getResourceByKey, initializeDatabaseCart } from "../../core/cache/core.js";
import { create } from "../../database/cart/data.js";
const database = {
    cart: {
        data: {
            create
        }
    }
}
import { create as createUuid } from "../../shared/uuid.js";
import { updateSessionResourceCart } from "../../core/cache/session.js";
import { rebuild } from "../../core/cache/session.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
}

export default async function (cartData) {
    try {
        if (!cartData.uuid) {
            cartData.uuid = createUuid();
        }
        await database.cart.data.create(cartData);
        await initializeDatabaseCart();
        await updateSessionResourceCart(cartData.resource_uuid, cartData.resource);
        await core.cache.session.rebuild("backend");
        return getResourceByKey("cart", "uuid", cartData.uuid)
    } catch(error) {
        throw error
    }
}