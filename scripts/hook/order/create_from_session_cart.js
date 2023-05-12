import * as database from "../../database/index.js";
import * as shared from "../../shared/index.js";
import * as core from "../../core/index.js";

export default async function(sessionId, orderUuid, resourceUuid, resource) {
    try {
        const sessionCart = await database.cart.data.getByResource(resource, resourceUuid);
        if (sessionCart === null) {
            throw "no session cart found"
        }
        if (!orderUuid) {
            orderUuid = shared.uuid.create()
        }
        await database.order.data.createFromCart(sessionCart.uuid, orderUuid);
        core.cache.session.clearSessionResourceCart(resource, sessionId);
        await core.cache.core.initializeDatabaseCart();
        return orderUuid;
    } catch(error) {
        throw error
    }
}