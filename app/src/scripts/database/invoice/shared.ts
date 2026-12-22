import type { Invoice, InvoiceRaw } from "@types";

export function extend(invoiceItem: InvoiceRaw): Invoice {
    const item = invoiceItem as InvoiceRaw & Invoice;
    item._resource = "invoice";
    return item;
}

/**
 * the invoice among the invoices and cancellations of an order that was not cancelled - there is at most one
 */
export function findOpenInvoice<T extends Pick<InvoiceRaw, "uuid" | "type" | "invoice_uuid">>(list: readonly T[]): T | null {
    return list.find(item => item.type === "invoice" && !list.some(entry => entry.invoice_uuid === item.uuid)) ?? null;
}
