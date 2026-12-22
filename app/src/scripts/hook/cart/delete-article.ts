import type { Article, Cart } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import hook from "@src/scripts/hook/index.js";
import { releaseCart } from "@src/scripts/hook/cart/reservation.js";

export default async function (
    cartUuid: Cart["uuid"],
    articleUuid: Article["uuid"]
): Promise<void> {
    const cartData = await hook["cart/get"](cartUuid);
    await releaseCart(cartUuid);
    await database.resource_has_resource.data.remove(
        cartUuid,
        "cart",
        articleUuid,
        "article",
        "article"
    );
    await core.cache.core.updateResource("cart", cartUuid);
    await core.cache.session.updateSessionResourceCart(
        cartData.resource_uuid,
        cartData.resource
    );
    await core.cache.session.rebuild("backend");
}
