import type { Context, ListenerTarget, ResourceUUID, SubscriptionStatus } from "@src/types/index.js";

import { toSessionDate } from "@src/scripts/listener/shared.js";
import { runWithStatus } from "./shared.js";

/** 
 * changes the state of a subscription in hubsome by hand - the provider keeps its own 
 */
export default async function (target: ListenerTarget[], options: { uuid: ResourceUUID }, utility: Context) {
    const { session, hook, locale, getValueFromTarget } = utility;
    await runWithStatus(utility, async function () {
        const { uuid: updated_by } = session.getIssuer();
        const paidUntil = getValueFromTarget<string>("paid_until", target, "string")?.trim();
        let date: Date | null;
        try {
            date = toSessionDate(paidUntil, session.id);
        } catch {
            throw locale.translate("Invalid date {value}.", { value: paidUntil });
        }
        await hook["subscription/update"]({
            uuid: options.uuid,
            status: getValueFromTarget<SubscriptionStatus>("status", target, "string"),
            paid_until: date ? date.toISOString() : null,
            updated_by
        });
        return locale.translate("Subscription updated successfully.");
    }, "Error while updating the subscription: {error}");
}
