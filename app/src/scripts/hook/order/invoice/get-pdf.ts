import type { ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import { renderInvoicePdf } from "@src/scripts/invoice/render.js";
import { StatusError } from "@src/scripts/shared/status.js";

/** the renderings that run - a second request waits for the first instead of starting another browser */
const running = new Map<ResourceUUID, Promise<Buffer>>();

/**
 * the document of an invoice (or a cancellation) as a pdf. it is rendered once and kept, so it stays the same when the
 * template changes later
 */
export default async function (invoiceUuid: ResourceUUID): Promise<{ pdf: Buffer; name: string }> {
    const invoice = await database.invoice.data.get(invoiceUuid);
    if (!invoice) {
        throw new StatusError(404, "not_found", `invoice with uuid ${invoiceUuid} not found`);
    }
    // a number may hold characters a file name can not, e.g. 0007/26
    const name = `${invoice.reference_number.replace(/[^\p{L}\p{N}._-]+/gu, "-")}.pdf`;
    const kept = await database.invoice.data.getPdf(invoiceUuid);
    if (kept) {
        return { pdf: kept, name };
    }
    let rendering = running.get(invoiceUuid);
    if (!rendering) {
        rendering = renderInvoicePdf(invoice)
            .then(pdf => database.invoice.data.setPdf(invoiceUuid, pdf))
            .finally(() => running.delete(invoiceUuid));
        running.set(invoiceUuid, rendering);
    }
    return { pdf: await rendering, name };
}
