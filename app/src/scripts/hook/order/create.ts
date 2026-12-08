import type { Article, Order, OrderStockOptions } from "@src/types/index.js";

import hook from "@src/scripts/hook/index.js";
import shared from "@src/scripts/shared/index.js";

export default async function (
    orderData: Order,
    articleUuidArray: Article["uuid"][],
    /** the stock - see `order/create-from-cart`. `oversell` for an order that was paid already */
    options: OrderStockOptions = {}
): Promise<Order> {
    if (
        !articleUuidArray ||
        !Array.isArray(articleUuidArray) ||
        articleUuidArray.length === 0
    ) {
        throw "invalid article array input";
    }
    // a cart of its own for the order
    const { uuid: cartUuid } = await hook["cart/create"]({
        resource: orderData.resource,
        resource_uuid: orderData.resource_uuid,
        identifier: `order-${shared.uuid.create()}`
    });
    try {
        // checked by the order itself - a paid order (oversell) is never stopped by the cart
        await hook["cart/set-article"](cartUuid, articleUuidArray, { stock_check: false });
        return await hook["order/create-from-cart"](cartUuid, orderData, options);
    } catch (error) {
        // the cart was only made for this order - it does not stay behind when the order fails
        try {
            await hook["cart/delete"](cartUuid);
        } catch (deleteError) {
            console.log(deleteError);
        }
        throw error;
    }
}
