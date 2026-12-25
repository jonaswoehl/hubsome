import type { Context, ListenerTarget } from "@src/types/index.js";

import { runWithStatus } from "../shared.js";

/**
 * links a subscription that exists at the provider to a member: recorded in hubsome, then its state is read
 * from the provider. a subscription started by a subscriber needs none of this, see `subscription/start`
 */
export default async function (target: ListenerTarget[], options: Record<string, any>, utility: Context) {
    const { client, session, hook, locale, getValueFromTarget } = utility;
    await runWithStatus(utility, async function () {
        const { uuid: created_by } = session.getIssuer();
        const externalId = getValueFromTarget<string>("external_id", target, "string")?.trim();
        const paymentMethodUuid = getValueFromTarget<string>("payment_method_uuid", target, "string");
        const articleUuid = getValueFromTarget<string>("article_uuid", target, "string");
        const memberUuid = getValueFromTarget<string>("resource_uuid", target, "string");
        if (!externalId || !paymentMethodUuid || !articleUuid || !memberUuid) {
            throw locale.translate("Payment method, id at the provider, article and member are needed.");
        }
        const subscription = await hook["subscription/create"]({
            payment_method_uuid: paymentMethodUuid,
            article_uuid: articleUuid,
            resource: "member",
            resource_uuid: memberUuid,
            external_id: externalId,
            status: "pending",
            created_by
        });
        const synced = await hook["subscription/sync"](subscription.uuid);
        client.execute("toggleOverlay", "#overlay-subscription-create", false);
        return locale.translate("Subscription {id} linked, its state is {status}.", { id: externalId, status: synced.status });
    }, "Error while linking the subscription: {error}");
}
