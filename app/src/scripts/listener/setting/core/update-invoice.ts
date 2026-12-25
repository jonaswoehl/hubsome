import type { Context, ListenerTarget } from "@src/types/index.js";

import { getNextReferenceNumber } from "@src/scripts/database/setting/core/reference.js";
import { getTargetValues, runWithStatus } from "../../shared.js";
import { readReferenceInput } from "./shared.js";

/**
 * the card invoices of the shop settings: whether they are made automatically, their numbers, the business that
 * writes them (`invoice_business`, empty for the business of the brand), the days until they are due and the note at
 * their end
 */
export default async function (target: ListenerTarget[], options: Record<string, any>, utility: Context) {
    const { session, hook, locale } = utility;
    const { uuid: updatedBy } = session.getIssuer();
    const value = getTargetValues(target);
    const text = (name: string): string | null => {
        const item = value[name];
        return typeof item === "string" && item.trim() ? item.trim() : null;
    };
    await runWithStatus(utility, async function () {
        const dueDays = value.invoice_due_days;
        const invoice = await hook["setting/core/update-invoice"]({
            automatic: value.invoice_automatic === true,
            reference: readReferenceInput(value, "invoice"),
            business: { uuid: text("invoice_business") },
            due_days: dueDays === null || dueDays === undefined || dueDays === "" ? null : Number(dueDays),
            note: text("invoice_note")
        }, updatedBy);
        return locale.translate("The invoice settings were saved. The next invoice gets the number {number}.", {
            number: await getNextReferenceNumber(invoice.reference)
        });
    }, "Error while saving the invoice settings: {error}");
}
