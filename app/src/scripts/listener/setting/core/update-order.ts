import type { Context, ListenerTarget } from "@src/types/index.js";

import { getNextReferenceNumber } from "@src/scripts/database/setting/core/order.js";
import { getErrorMessage } from "@src/scripts/shared/status.js";
import { getTargetValues } from "../../shared.js";
import { readReferenceInput } from "./shared.js";

/**
 * the card orders of the shop settings: the order numbers (the pattern with its variables, next number, digits, when
 * the number starts again) and who gets the mails of an order - the message shows the number the next order gets
 */
export default async function (target: ListenerTarget[], options: Record<string, any>, utility: Context) {
    const { client, session, hook, locale } = utility;
    const { uuid: updatedBy } = session.getIssuer();
    const value = getTargetValues(target);
    try {
        client.execute("toggleLoadingOverlay", true);
        const order = await hook["setting/core/update-order"]({
            reference: readReferenceInput(value, "order"),
            mail: {
                customer: value.order_mail_customer === true,
                notify: typeof value.order_mail_notify === "string" ? value.order_mail_notify : null
            }
        }, updatedBy);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("The order settings were saved. The next order gets the number {number}.", {
                number: await getNextReferenceNumber(order.reference)
            })
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        const message = getErrorMessage(error);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while saving the order settings: {error}", { error: message })
        );
        throw error;
    }
}
