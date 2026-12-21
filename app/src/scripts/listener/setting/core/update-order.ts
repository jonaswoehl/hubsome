import type { Context, ListenerTarget, SettingCoreOrderReset } from "@src/types/index.js";

import { getNextReferenceNumber } from "@src/scripts/database/setting/core/order.js";

/**
 * the card orders of the shop settings: the order numbers (the pattern with its variables, next number, digits, when
 * the number starts again) and who gets the mails of an order - the message shows the number the next order gets
 */
export default async function (target: ListenerTarget[], options: Record<string, any>, utility: Context) {
    const { client, session, hook, locale } = utility;
    const { uuid: updatedBy } = session.getIssuer();
    const value: Record<string, unknown> = {};
    for (const item of target) {
        if (item.attributes.name) {
            value[item.attributes.name] = item.value;
        }
    }
    try {
        client.execute("toggleLoadingOverlay", true);
        const order = await hook["setting/core/update-order"]({
            reference: {
                pattern: typeof value.order_pattern === "string" ? value.order_pattern.trim() : "",
                next: Number(value.order_next),
                digits: Number(value.order_digits),
                reset: (typeof value.order_reset === "string" ? value.order_reset : "never") as SettingCoreOrderReset
            },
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
        const message = typeof error === "object" && error !== null && "message" in error ? String(error.message) : String(error);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while saving the order settings: {error}", { error: message })
        );
        throw error;
    }
}
