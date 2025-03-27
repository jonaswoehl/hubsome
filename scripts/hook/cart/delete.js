import { initializeResource } from "../../core/cache/core.js";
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
};
import get from "./get.js";
const hook = {
    "cart/get": get
};
import { rebuild } from "../../core/cache/session.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
};

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} cartUuid
 * @param {object} [options]
 * @param {boolean} [options.cache_rebuild] skip rebuilding the core cache, can be helpful for performance improvements when batch creating
 */
export default async function (cartUuid, options) {
    try {
        const cartData = await hook["cart/get"](cartUuid);
        await database.resource_has_resource.all.removeResource(
            "cart",
            cartUuid
        );
        await database.cart.data.remove(cartUuid);
        await initializeResource("cart");
        await updateSessionResourceCart(
            cartData.resource_uuid,
            cartData.resource
        );
        if (options && options.cache_rebuild === false) {
            return true;
        }
        await core.cache.session.rebuild();
    } catch (error) {
        throw error;
    }
}
