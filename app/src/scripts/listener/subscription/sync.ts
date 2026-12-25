import type { Context, ListenerTarget, ResourceUUID } from "@src/types/index.js";

import { runWithStatus } from "../shared.js";

/** 
 * reads the state of a subscription from its provider again 
 */
export default async function (target: ListenerTarget[], options: { uuid: ResourceUUID }, utility: Context) {
    const { hook, locale } = utility;
    await runWithStatus(utility, async function () {
        const subscription = await hook["subscription/sync"](options.uuid);
        return locale.translate("State read from the provider: {status}.", { status: subscription.status });
    }, "Error while reading the subscription from the provider: {error}");
}
