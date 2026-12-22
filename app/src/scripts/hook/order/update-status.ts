import type { Order, OrderStatus, ResourceUUID } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";
import hook from "@src/scripts/hook/index.js";
import { createInvoiceAutomatic } from "@src/scripts/invoice/automatic.js";
import { queueOrderMail } from "@src/scripts/email/order.js";
import { recordEvent } from "../event/shared.js";

export const orderStatusValid: OrderStatus[] = [
    "pending",
    "confirmed",
    "processing",
    "shipped",
    "delivered",
    "closed",
    "cancelled"
];

/**
 * changes the status of an order, e.g. to `confirmed` once the payment of an invoice arrived or to `shipped` - the
 * buyer gets the mail `order_updated`. `cancelled` is `order/cancel`, which gives the stock back. a cancelled order
 * keeps its status. records the event `update` of the order with the status before and after
 */
export default async function (
    orderUuid: ResourceUUID,
    status: OrderStatus,
    options: { updated_by?: ResourceUUID | null } = {}
): Promise<Order> {
    if (!orderStatusValid.includes(status)) {
        throw `the status of an order is one of ${orderStatusValid.join(", ")}`;
    }
    const order = await database.order.data.get(orderUuid);
    if (!order) {
        throw `order with uuid ${orderUuid} not found`;
    }
    if (status === "cancelled") {
        return await hook["order/cancel"](orderUuid, { updated_by: options.updated_by ?? null });
    }
    if (order.status === "cancelled") {
        throw "a cancelled order keeps its status";
    }
    if (order.status === status) {
        return core.cache.core.getResourceByKey<Order>("order", "uuid", orderUuid);
    }
    await database.order.data.updateStatus(orderUuid, status, options.updated_by ?? null);
    await recordEvent({
        resource: "order",
        resource_uuid: orderUuid,
        event: "update",
        created_by: options.updated_by ?? null,
        data: { change: { status: { from: order.status, to: status } } }
    });
    await core.cache.core.updateResource("order", orderUuid);
    await core.cache.session.rebuild();
    const invoice = await createInvoiceAutomatic(core.cache.core.getResourceByKey<Order>("order", "uuid", orderUuid));
    const orderUpdated = core.cache.core.getResourceByKey<Order>("order", "uuid", orderUuid);
    queueOrderMail(orderUpdated, "order_updated", invoice);
    return orderUpdated;
}
