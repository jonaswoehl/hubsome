import type { Invoice, ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import { transaction } from "@src/scripts/database/setup/connection.js";
import { takeInvoiceNumber } from "@src/scripts/database/setting/core/invoice.js";
import { buildCancellation } from "@src/scripts/invoice/data.js";
import { StatusError } from "@src/scripts/shared/status.js";
import { getEventContext } from "../../event/context.js";
import { finish } from "./create.js";

/**
 * cancels an invoice: an invoice is never deleted or changed, a second document with the next number takes it back
 * (the same lines, every amount negative). the order can get a new invoice afterwards, e.g. with a corrected address.
 * `order/cancel` does it for the order it cancels
 */
export default async function (
    invoiceUuid: ResourceUUID,
    options: { created_by?: ResourceUUID | null } = {}
): Promise<Invoice> {
    const invoice = await database.invoice.data.get(invoiceUuid);
    if (!invoice) {
        throw new StatusError(404, "not_found", `invoice with uuid ${invoiceUuid} not found`);
    }
    if (invoice.type !== "invoice") {
        throw new StatusError(409, "invoice_is_cancellation", `${invoice.reference_number} is a cancellation itself`);
    }
    const date = new Date();
    const uuid = await transaction(async function (client) {
        await client.query('SELECT 1 FROM invoice WHERE uuid = $1 FOR UPDATE', [invoiceUuid]);
        const cancellation = (await database.invoice.data.getByOrder(invoice.order_uuid, client)).find(item => item.invoice_uuid === invoiceUuid);
        if (cancellation) {
            throw new StatusError(409, "invoice_cancelled", `the invoice ${invoice.reference_number} was cancelled by ${cancellation.reference_number}`);
        }
        return await database.invoice.data.create({
            reference_number: await takeInvoiceNumber(client, date),
            type: "cancellation",
            order_uuid: invoice.order_uuid,
            invoice_uuid: invoiceUuid,
            data: buildCancellation(invoice, { date }),
            created_by: options.created_by ?? getEventContext()?.created_by ?? invoice.created_by
        }, client);
    });
    return await finish(uuid, "invoice/cancel", options.created_by);
}
