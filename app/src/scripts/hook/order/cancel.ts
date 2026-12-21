import type { Order, ResourceUUID } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";
import release from "@src/scripts/hook/article/stock/release.js";
import { queueOrderMail } from "@src/scripts/email/order.js";
import { recordEvent } from "../event/shared.js";

/**
 * cancels an order: the status becomes `cancelled` and the stock the order took is given back - exactly what it
 * took (`stock_change`), once (`stock_released`). an order from before the stock was kept gives nothing back.
 * the payment is not refunded - that is done at the provider. records the event `cancel` of the order
 */
export default async function (
    orderUuid: ResourceUUID,
    options: { updated_by?: string | null } = {}
): Promise<Order> {
    const order = await database.order.data.get(orderUuid);
    if (!order) {
        throw `order with uuid ${orderUuid} not found`;
    }
    const updatedBy = options.updated_by ?? null;
    if (order.status === "cancelled" && (order.stock_released || !order.stock_change?.length)) {
        return core.cache.core.getResourceByKey<Order>("order", "uuid", orderUuid);
    }
    if (!order.stock_released && order.stock_change?.length) {
        await release(order.stock_change, { order_uuid: orderUuid });
        await database.order.data.updateStock(orderUuid, { stock_released: true });
    }
    await database.order.data.updateStatus(orderUuid, "cancelled", updatedBy);
    await recordEvent({
        resource: "order",
        resource_uuid: orderUuid,
        event: "cancel",
        created_by: updatedBy,
        data: { stock_change: order.stock_change ?? null, status_before: order.status }
    });
    await core.cache.core.updateResource("order", orderUuid);
    await core.cache.session.rebuild();
    const orderCancelled = core.cache.core.getResourceByKey<Order>("order", "uuid", orderUuid);
    // once - the buyer is told when the order turns cancelled, not when its stock is given back later
    if (order.status !== "cancelled") {
        queueOrderMail(orderCancelled, "order_cancelled");
    }
    return orderCancelled;
}
