import { initializeResource } from "../../core/cache/core.js";
import { updateSessionResourceCart } from "../../core/cache/session.js";
import { removeResource } from "../../database/resource_has_resource/all.js";
import { remove } from "../../database/cart/data.js";
import { getByResource } from "../../database/cart/all.js";
const database = {
    cart: {
        data: {
            remove
        },
        all: {
            getByResource
        }
    },
    resource_has_resource: {
        all: {
            removeResource
        }
    }
}
import { rebuild } from "../../core/cache/session.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
}

export default async function(resource, resourceUuid, options) {
    try {
        const cartAll = await database.cart.all.getByResource(resource, resourceUuid);
        if (!cartAll) {
            return
        }
        for (const item of cartAll) {
            await database.resource_has_resource.all.removeResource("cart", item.uuid);
            await database.cart.data.remove(item.uuid);
        }
        await initializeResource("cart");
        await updateSessionResourceCart(resourceUuid, resource);
        if (options && options.cache_rebuild === false) {
            return true
        }
        await core.cache.session.rebuild();
        return true
    } catch(error) {
        throw error
    }
}