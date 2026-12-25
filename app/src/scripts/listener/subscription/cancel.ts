import type { Context, ListenerTarget, ResourceUUID } from "@src/types/index.js";

import { runWithStatus } from "../shared.js";

/** 
 * cancels a subscription at its provider - usable until the end of the period that is paid 
 */
export default async function (target: ListenerTarget[], options: { uuid: ResourceUUID }, utility: Context) {
    const { hook, locale, session } = utility;
    await runWithStatus(utility, async function () {
        const { uuid: updated_by } = session.getIssuer();
        const subscription = await hook["subscription/cancel"](options.uuid, { reason: "cancelled in the backend", updated_by });
        return locale.translate("Subscription cancelled, its state is {status}.", { status: subscription.status });
    }, "Error while cancelling the subscription: {error}");
}
