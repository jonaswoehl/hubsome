import { initializeDatabaseCart } from "../../core/cache/core.js";
import { updateSessionResourceCart } from "../../core/cache/session.js";
import { update as resourceHasResourceUpdate } from "../../database/resource_has_resource/all.js";
const database = {
    resource_has_resource: {
        all: {
            update: resourceHasResourceUpdate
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
        await database.resource_has_resource.all.update("cart", cartUuid, "article", articleUuidArray.map(function(item) {
            return {
                target_resource_uuid: item,
                target_resource: "article"
            }
        }));
        await initializeDatabaseCart();
        await updateSessionResourceCart(cartData.resource_uuid, cartData.resource);
        await core.cache.session.rebuild("backend");
        return
    } catch(error) {
        throw error
    }
}