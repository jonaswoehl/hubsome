import type { Article, Order } from "@src/types/index.js";

import hook from "@src/scripts/hook/index.js";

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
    const { uuid: cartUuid } = await hook["cart/create"]({
        resource: orderData.resource,
        resource_uuid: orderData.resource_uuid
    });
    await hook["cart/set-article"](cartUuid, articleUuidArray);
    const orderCreated = await hook["order/create-from-cart"](
        cartUuid,
        orderData
    );
    return orderCreated;
}
