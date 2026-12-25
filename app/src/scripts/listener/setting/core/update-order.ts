import type { Context, ListenerTarget } from "@src/types/index.js";

import { getNextReferenceNumber } from "@src/scripts/database/setting/core/order.js";
import { getTargetValues, runWithStatus } from "../../shared.js";
import { readReferenceInput } from "./shared.js";

/**
 * the card orders of the shop settings: the order numbers (the pattern with its variables, next number, digits, when
 * the number starts again) and who gets the mails of an order - the message shows the number the next order gets
 */
export default async function (target: ListenerTarget[], options: Record<string, any>, utility: Context) {
    const { session, hook, locale } = utility;
    const { uuid: updatedBy } = session.getIssuer();
    const value = getTargetValues(target);
    await runWithStatus(utility, async function () {
        const order = await hook["setting/core/update-order"]({
            reference: readReferenceInput(value, "order"),
            mail: {
                customer: value.order_mail_customer === true,
                notify: typeof value.order_mail_notify === "string" ? value.order_mail_notify : null
            }
        }, updatedBy);
        return locale.translate("The order settings were saved. The next order gets the number {number}.", {
            number: await getNextReferenceNumber(order.reference)
        });
    }, "Error while saving the order settings: {error}");
}
