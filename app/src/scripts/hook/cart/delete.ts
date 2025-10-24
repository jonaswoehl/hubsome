import type { Cart } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import hook from "@src/scripts/hook/index.js";

export default async function (
    cartUuid: Cart["uuid"],
    options?: {
        /** skip rebuilding the core cache, can be helpful for performance improvements when batch creating */
        cache_rebuild?: boolean;
    }
): Promise<void> {
    const cartData = await hook["cart/get"](cartUuid);
    await database.resource_has_resource.all.removeResource("cart", cartUuid);
    await database.cart.data.remove(cartUuid);
    await core.cache.core.initializeResource("cart");
    await core.cache.session.updateSessionResourceCart(
        cartData.resource_uuid,
        cartData.resource
    );
    if (options && options.cache_rebuild === false) {
        return;
    }
    await core.cache.session.rebuild();
}
