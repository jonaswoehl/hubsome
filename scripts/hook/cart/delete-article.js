import { updateResource } from "../../core/cache/core.js";
import { updateSessionResourceCart } from "../../core/cache/session.js";
import { remove } from "../../database/resource_has_resource/data.js";

const database = {
    resource_has_resource: {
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
        await database.resource_has_resource.data.remove(cartUuid, "cart", articleUuid, "article", "article");
        await updateResource("cart", cartUuid);
        await updateSessionResourceCart(cartData.resource_uuid, cartData.resource);
        await core.cache.session.rebuild("backend");
        return true
    } catch(error) {
        throw error
    }
}