import type { Order, OrderInsert, ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import hook from "@src/scripts/hook/index.js";
import shared from "@src/scripts/shared/index.js";

export default async function (
    cartUuid: ResourceUUID,
    orderData: OrderInsert
): Promise<Order> {
    const cartData = await database.cart.data.get(cartUuid);
    if (!cartData) {
        throw `cart with uuid ${cartUuid} not found`;
    }
    const cartExtended = await database.cart.shared.extend(cartData);
    if (
        !cartExtended.article ||
        !Array.isArray(cartExtended.article) ||
        cartExtended.article.length === 0
    ) {
        throw `no articles in cart ${cartExtended.uuid}`;
    }
    orderData.article = cartExtended.article;
    const uuid = await database.order.data.create(orderData);
    for (const article of cartExtended.article) {
        const config = {
            snapshot: database.order.shared.getSnapshotFromArticle(article)
        };
        await database.resource_has_resource.data.add(
            uuid,
            "order",
            article.uuid,
            "article",
            "article",
            config
        );
    }
    await hook["cart/delete"](cartUuid, {
        cache_rebuild: false
    });
    await core.cache.core.addResource("order", uuid);
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey("order", "uuid", uuid);
}
