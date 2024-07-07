import { initializeDatabaseCart } from "../../core/cache/core.js";
import { updateSessionResourceCart } from "../../core/cache/session.js";
import { remove } from "../../database/cart_has_resource/data.js";
const database = {
    cart_has_resource: {
        data: {
            remove
        }
    }
}
import get from "./get.js";
const hook = {
    "cart/get": get
}
import { rebuild } from "../../core/cache/session.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
}

export default async function(cartUuid, articleUuid) {
    try {
        const cartData = await hook["cart/get"](cartUuid);
        await database.cart_has_resource.data.remove(cartUuid, "article", articleUuid);
        await initializeDatabaseCart();
        await updateSessionResourceCart(cartData.resource_uuid, cartData.resource);
        await core.cache.session.rebuild("backend");
        return true
    } catch(error) {
        throw error
    }
}