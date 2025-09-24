import type { Cart, CartInsert } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import shared from "@src/scripts/shared/index.js";

export default async function (cartData: CartInsert): Promise<Cart> {
    if (!cartData.uuid) {
        cartData.uuid = shared.uuid.create();
    }
    await database.cart.data.create(cartData);
    await core.cache.core.addResource("cart", cartData.uuid);
    await core.cache.session.updateSessionResourceCart(
        cartData.resource_uuid,
        cartData.resource
    );
    await core.cache.session.rebuild("backend");
    return core.cache.core.getResourceByKey("cart", "uuid", cartData.uuid);
}
