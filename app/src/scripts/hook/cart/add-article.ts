import type { Article, Cart } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import hook from "@src/scripts/hook/index.js";
import { releaseCart } from "@src/scripts/hook/cart/reservation.js";
import core from "@src/scripts/core/index.js";
import check from "@src/scripts/hook/article/stock/check.js";
import { fromArticle } from "@src/scripts/hook/article/stock/shared.js";

/**
 * adds one unit of an article to the requested cart - throws a `StockError` (409, `sold_out` or
 * `insufficient_stock`) if the article can not be bought once more than the cart holds already
 */
export default async function (
    cartUuid: Cart["uuid"],
    articleUuid: Article["uuid"]
): Promise<void> {
    const cartData = await hook["cart/get"](cartUuid);
    await releaseCart(cartUuid);
    const inCart = fromArticle(cartData.article).find(item => item.uuid === articleUuid)?.amount ?? 0;
    check([{ uuid: articleUuid, amount: inCart + 1 }]);
    await database.resource_has_resource.data.add(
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
