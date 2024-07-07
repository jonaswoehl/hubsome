import { initializeDatabaseCart } from "../../core/cache/core.js";
import { updateSessionResourceCart } from "../../core/cache/session.js";
import { clear } from "../../database/cart_has_resource/all.js";
import { remove } from "../../database/cart/data.js";
const database = {
    cart: {
        data: {
            remove
        }
    },
    cart_has_resource: {
        all: {
            clear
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

export default async function(cartUuid) {
    try {
        const cartData = await hook["cart/get"](cartUuid);
        await database.cart_has_resource.all.clear(cartUuid);
        await database.cart.data.remove(cartUuid);
        await initializeDatabaseCart();
        await updateSessionResourceCart(cartData.resource_uuid, cartData.resource);
        await core.cache.session.rebuild();
        return true
    } catch(error) {
        throw error
    }
}