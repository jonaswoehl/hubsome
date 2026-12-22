import type { Invoice, Order, Setting } from "@types";

import core from "@src/scripts/core/index.js";
import hook from "@src/scripts/hook/index.js";
import { findOpenInvoice } from "@src/scripts/database/invoice/shared.js";
import { isOrderPaid } from "./data.js";
import { StatusError } from "@src/scripts/shared/status.js";

/**
 * whether hubsome makes the invoice of the order now, see `SettingCoreInvoice.automatic`
 */
export function isInvoiceDue(order: Order): boolean {
    if (order.status === "cancelled" || getOpenInvoice(order)) {
        return false;
    }
    return isOrderPaid(order) || order.payment_method?.type === "invoice" || order.status !== "pending";
}

/**
 * the invoice of an order that was not cancelled - there is at most one
 */
export function getOpenInvoice(order: Pick<Order, "invoice">): NonNullable<Order["invoice"]>[number] | null {
    return findOpenInvoice(order.invoice ?? []);
}

/**
 * makes the invoice of an order, if the settings say so and it is time for it - for the hooks of the orders, which do
 * not fail by it: an invoice that could not be made (e.g. the tax number is missing) is made in the backend later
 */
export async function createInvoiceAutomatic(order: Order): Promise<Invoice | null> {
    const setting = core.cache.core.get<Setting>("setting");
    if (!setting.core.invoice?.automatic || !isInvoiceDue(order)) {
        return null;
    }
    try {
        return await hook["order/invoice/create"](order.uuid);
    } catch (error) {
        console.error(`[invoice] the invoice of the order ${order.reference_number} was not made`, error instanceof StatusError ? error.message : error);
        return null;
    }
}
