import type { ResourceUUID, Subscription } from "@src/types/index.js";

import hook from "@src/scripts/hook/index.js";
import { getProvider } from "./provider.js";
import { getSubscription } from "./shared.js";

/**
 * takes over a subscription the subscriber just approved, without waiting for the webhook: `id` is what the
 * provider handed back - the subscription id of the paypal button (`onApprove`), or the checkout of stripe
 * (left out, the checkout `subscription/start` created is read). the subscription at the provider has to
 * have been started for this subscription of hubsome
 */
export default async function (subscriptionUuid: ResourceUUID, id?: string | null): Promise<Subscription> {
    const subscription = getSubscription(subscriptionUuid);
    if (!subscription) {
        throw `subscription ${subscriptionUuid} not found`;
    }
    const { paymentMethod, provider } = getProvider(subscription.payment_method_uuid);
    const given = id ?? subscription.external_id ?? (typeof subscription.config?.checkout_id === "string" ? subscription.config.checkout_id : null);
    if (!given) {
        throw "nothing to confirm the subscription with";
    }
    const externalId = await provider.resolveExternalId(paymentMethod, given);
    const remote = await provider.getSubscription(paymentMethod, externalId);
    if (remote.reference !== subscription.uuid) {
        throw "the subscription at the provider was not started for this subscription";
    }
    return hook["subscription/sync"](subscription.uuid, externalId);
}
