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

export default async function (resource, resourceUuid, uuid) {
    try {
        if (!uuid) {
            uuid = createUuid();
        }
        await database.cart.data.create({
            uuid,
            resource,
            resource_uuid: resourceUuid
        });
        await initializeDatabaseCart();
        await updateSessionResourceCart(resourceUuid, resource);
        await core.cache.session.rebuild("backend");
        return getResourceByKey("cart", "uuid", uuid)
    } catch(error) {
        throw error
    }
}