import { initializeDatabaseCart } from "../../core/cache/core.js";
import { updateSessionResourceCart } from "../../core/cache/session.js";
import { removeResource } from "../../database/resource_has_resource/all.js";
import { remove } from "../../database/cart/data.js";
const database = {
    cart: {
        data: {
            remove
        }
    },
    resource_has_resource: {
        all: {
            removeResource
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

export default async function(cartUuid, options) {
    try {
        const cartData = await hook["cart/get"](cartUuid);
        await database.resource_has_resource.all.removeResource("cart", cartUuid);
        await database.cart.data.remove(cartUuid);
        await initializeDatabaseCart();
        await updateSessionResourceCart(cartData.resource_uuid, cartData.resource);
        if (options && options.cache_rebuild === false) {
            return true
        }
        await core.cache.session.rebuild();
        return true
    } catch(error) {
        throw error
    }
}