import type { Business, Country, Invoice, InvoiceRaw, Order, ResourceUUID, Setting } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";
import { transaction } from "@src/scripts/database/setup/connection.js";
import { findOpenInvoice } from "@src/scripts/database/invoice/shared.js";
import { takeInvoiceNumber } from "@src/scripts/database/setting/core/invoice.js";
import { buildInvoice } from "@src/scripts/invoice/data.js";
import { getSupportedOrDefault } from "@src/scripts/locale/request.js";
import { StatusError } from "@src/scripts/shared/status.js";
import { getEventContext } from "../../event/context.js";
import { recordEvent } from "../../event/shared.js";

/**
 * makes the invoice of an order: takes the next number of the sequence of the invoices (setting `core.invoice`) and
 * keeps what the invoice says. number and invoice are written in one transaction, so the sequence has no gaps. an
 * order has one invoice at a time - another one can be made once it was cancelled (`order/invoice/cancel`). the
 * document is rendered when it is asked for first, see `order/invoice/get-pdf`
 */
export default async function (
    orderUuid: ResourceUUID,
    options: {
        /** whether it is marked as paid - left out, it is told from the payments and the status of the order */
        paid?: boolean;
        created_by?: ResourceUUID | null;
    } = {}
): Promise<Invoice> {
    const order = core.cache.core.findResourceByKey<Order>("order", "uuid", orderUuid);
    if (!order) {
        throw new StatusError(404, "not_found", `order with uuid ${orderUuid} not found`);
    }
    if (order.status === "cancelled") {
        throw new StatusError(409, "order_cancelled", `the order ${order.reference_number} is cancelled`);
    }
    const date = new Date();
    const data = buildInvoice(order, core.cache.core.get<Setting>("setting").core, {
        countries: core.cache.core.get<Country>("country") ?? [],
        // the cache of the businesses, not the copy of the settings - it is current after every change of a business
        businesses: core.cache.core.get<Business>("business") ?? [],
        locale: getSupportedOrDefault(order.locale),
        date,
        paid: options.paid
    });
    const uuid = await transaction(async function (client) {
        // two at the same time wait for each other here, the second one finds the invoice of the first. so does
        // `order/cancel`: an order cancelled meanwhile gets no invoice, one cancelled afterwards cancels it
        const { rows } = await client.query<{ status: string }>('SELECT status FROM "order" WHERE uuid = $1 FOR UPDATE', [orderUuid]);
        if (rows.at(0)?.status === "cancelled") {
            throw new StatusError(409, "order_cancelled", `the order ${order.reference_number} is cancelled`);
        }
        const existing = await database.invoice.data.getByOrder(orderUuid, client);
        const open = findOpenInvoice(existing);
        if (open) {
            throw new StatusError(409, "invoice_exists", `the order ${order.reference_number} has the invoice ${open.reference_number}`);
        }
        return await database.invoice.data.create({
            reference_number: await takeInvoiceNumber(client, date),
            type: "invoice",
            order_uuid: orderUuid,
            data,
            // made on its own, e.g. by the webhook of a provider - then it is made for the buyer, like the order
            created_by: options.created_by ?? getEventContext()?.created_by ?? order.resource_uuid
        }, client);
    });
    return await finish(uuid, "invoice/create", options.created_by);
}

/**
 * the event and the caches of an invoice (or a cancellation) that was written
 */
export async function finish(uuid: ResourceUUID, event: "invoice/create" | "invoice/cancel", createdBy?: ResourceUUID | null): Promise<Invoice> {
    const invoice = database.invoice.shared.extend(await database.invoice.data.get(uuid) as InvoiceRaw);
    await recordEvent({
        resource: "order",
        resource_uuid: invoice.order_uuid,
        event,
        created_by: createdBy ?? null,
        data: { invoice_uuid: invoice.uuid, reference_number: invoice.reference_number }
    });
    await core.cache.core.updateResource("order", invoice.order_uuid);
    await core.cache.session.rebuild();
    return invoice;
}
