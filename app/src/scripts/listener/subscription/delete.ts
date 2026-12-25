import type { Context, ListenerTarget, ResourceUUID } from "@src/types/index.js";

import { runWithStatus } from "../shared.js";

/** 
 * deletes the record of a subscription in hubsome - the subscription at the provider stays 
 */
export default async function (target: ListenerTarget[], options: { uuid: ResourceUUID }, utility: Context) {
    const { hook, locale } = utility;
    await runWithStatus(utility, async function () {
        await hook["subscription/delete"](options.uuid);
        return locale.translate("Subscription deleted successfully.");
    }, "Error while deleting the subscription: {error}");
}
