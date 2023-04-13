import * as database from "../../database/index.js";
import * as shared from "../../shared/index.js";
import * as core from "../../core/index.js";

export default async function(cartUuid, orderUuid) {
    try {
        if (!orderUuid) {
            orderUuid = shared.uuid.create();
        }
        await database.order.data.createFromCart(cartUuid, orderUuid);
        await core.cache.core.initializeDatabaseCart();
        return orderUuid;
    } catch(error) {
        throw error
    }
}