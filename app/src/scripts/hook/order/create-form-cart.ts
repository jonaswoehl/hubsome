import type { Order, OrderInsert, OrderStockOptions, ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import hook from "@src/scripts/hook/index.js";
import release from "@src/scripts/hook/article/stock/release.js";
import reserve from "@src/scripts/hook/article/stock/reserve.js";
import { fromArticle } from "@src/scripts/hook/article/stock/shared.js";
import { recordEvent } from "../event/shared.js";

export default async function (
    cartUuid: ResourceUUID,
    orderData: OrderInsert,
    options: OrderStockOptions = {}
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
    const mode = options.stock ?? "reserve";
    // the stock first - an article that can not be bought stops the order before anything is written
    const stock = mode === "reserved"
        ? { change: options.stock_change ?? [], oversold: [] }
        : await reserve(fromArticle(cartExtended.article), { allow_negative: mode === "oversell" });
    let uuid: ResourceUUID;
    try {
        orderData.article = cartExtended.article;
        uuid = await database.order.data.create(orderData);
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
    } catch (error) {
        // the order was not made - the stock it took is given back
        try {
            await release(stock.change);
        } catch (releaseError) {
            console.error("unable to give the stock of a failed order back", releaseError);
        }
        throw error;
    }
    if (stock.change.length > 0 || stock.oversold.length > 0) {
        await database.order.data.updateStock(uuid, {
            stock_change: stock.change,
            ...(stock.oversold.length > 0 ? { stock_oversold: true } : {})
        });
    }
    if (stock.oversold.length > 0) {
        await recordEvent({
            resource: "order",
            resource_uuid: uuid,
            event: "oversold",
            data: { article_uuid: stock.oversold }
        });
    }
    await hook["cart/delete"](cartUuid, {
        cache_rebuild: false
    });
    await core.cache.core.addResource("order", uuid);
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey("order", "uuid", uuid);
}
