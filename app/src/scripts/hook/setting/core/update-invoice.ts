import type { Business, ResourceUUID, Setting, SettingCoreInvoice } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";
import { prepareReference } from "@src/scripts/database/setting/core/reference.js";
import { StatusError } from "@src/scripts/shared/status.js";

/**
 * the settings of the invoices: whether hubsome makes them on its own (`automatic`), their numbers (`reference`, a
 * sequence of its own with the same variables as the order numbers), the business that writes them (`business.uuid`,
 * null for the business of the brand - name, address, tax number, contact and bank account are its own), the days
 * until they are due (`due_days`, or null) and a text at their end (`note`). invoices made already keep what they say
 */
export default async function (
    invoice: SettingCoreInvoice,
    updatedBy?: ResourceUUID | null
): Promise<SettingCoreInvoice> {
    if (!invoice?.reference || typeof invoice.reference !== "object") {
        throw new StatusError(422, "invalid_body", "the invoice settings need reference");
    }
    if (typeof invoice.automatic !== "boolean") {
        throw new StatusError(422, "invalid_body", "automatic is true or false");
    }
    const reference = await prepareReference(invoice.reference, "invoice");
    const businessUuid = invoice.business?.uuid ?? null;
    if (businessUuid !== null && (typeof businessUuid !== "string"
        || !core.cache.core.get<Business>("business")?.some(item => item.uuid === businessUuid))) {
        throw new StatusError(422, "invoice_business_invalid", "business.uuid is a business of the instance or null for the business of the brand");
    }
    const dueDays = invoice.due_days ?? null;
    if (dueDays !== null && (!Number.isInteger(dueDays) || dueDays < 0 || dueDays > 365)) {
        throw new StatusError(422, "invoice_due_invalid", "due_days is a whole number from 0 to 365 or null");
    }
    const note = invoice.note ?? null;
    if (note !== null && (typeof note !== "string" || note.length > 2000)) {
        throw new StatusError(422, "invoice_note_invalid", "the note is a text of at most 2000 characters or null");
    }
    await database.setting.core.invoice.update({
        automatic: invoice.automatic,
        reference,
        business: { uuid: businessUuid },
        due_days: dueDays,
        note: note?.trim() || null
    }, updatedBy);
    await core.cache.core.initializeResource("setting");
    await core.cache.session.rebuild();
    return core.cache.core.get<Setting>("setting").core.invoice;
}
