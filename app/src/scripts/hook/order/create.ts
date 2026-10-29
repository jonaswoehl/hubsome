import type { Article, Order } from "@src/types/index.js";

import hook from "@src/scripts/hook/index.js";
import shared from "@src/scripts/shared/index.js";

export default async function (
    orderData: Order,
    articleUuidArray: Article["uuid"][]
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
        await hook["cart/set-article"](cartUuid, articleUuidArray);
        return await hook["order/create-from-cart"](cartUuid, orderData);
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
