import type { Context, ListenerTarget, Order, SessionData } from "@src/types/index.js";

import { getOpenInvoice } from "@src/scripts/invoice/automatic.js";

/**
 * downloads the invoice of an own order: `option-uuid` is the uuid of the order, or with `option-invoice` the uuid of
 * one of its invoices (or their cancellations, see `order.invoice`). an order of someone else is like one that does
 * not exist. sets the temporary value `invoice_error` (`{ code }`: `invoice_not_found` or `invoice_failed`) and refreshes
 */
export default async function (
    target: ListenerTarget[],
    options: { uuid?: string; invoice?: string },
    context: SessionData,
    utility: Context
) {
    const { client, hook, session, setTempValue } = utility;
    const fail = async function (code: string) {
        setTempValue("invoice_error", { code });
        await client.refresh();
    };
    const { resource, uuid } = session.getIssuer();
    const order = (hook["cache/get-resource"]<Order>("order") ?? [])
        .find(item => item.uuid === options.uuid && item.resource === resource && item.resource_uuid === uuid);
    const invoice = order
        ? options.invoice
            ? order.invoice?.find(item => item.uuid === options.invoice)
            : getOpenInvoice(order)
        : null;
    if (!invoice) {
        return fail("invoice_not_found");
    }
    try {
        const { pdf, name } = await hook["order/invoice/get-pdf"](invoice.uuid);
        setTempValue("invoice_error", null);
        client.download(pdf, name);
    } catch (error) {
        console.error("[@hubsome/order/download-invoice]", error);
        return fail("invoice_failed");
    }
}
