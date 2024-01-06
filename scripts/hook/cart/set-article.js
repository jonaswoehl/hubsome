import { initializeDatabaseCart } from "../../core/cache/core.js";
import { updateSessionResourceCart } from "../../core/cache/session.js";
import { update } from "../../database/cart_has_resource/data.js";
const database = {
    cart_has_resource: {
        data: {
            update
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

export default async function(cartUuid, articleUuidArray) {
    try {
        const cartData = await hook["cart/get"](cartUuid);
        await database.cart_has_resource.data.update(cartUuid, "article", articleUuidArray);
        await initializeDatabaseCart();
        await updateSessionResourceCart(cartData.resource_uuid, cartData.resource);
        await core.cache.session.rebuild("backend");
        return
    } catch(error) {
        throw error
    }
}