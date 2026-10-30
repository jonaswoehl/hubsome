import type { ResourceUUID, Subscription, SubscriptionStatus } from "@src/types/index.js";

import hook from "@src/scripts/hook/index.js";
import { getProvider } from "./provider.js";
import { getSubscription } from "./shared.js";

/**
 * reads the current state of a subscription from its provider and takes it over - status, the end of the
 * paid period and its id there. reading rather than trusting a single notification keeps hubsome right when
 * notifications arrive twice or out of order. a paid period is never shortened by a provider that stops
 * reporting it (paypal on a cancelled subscription)
 */
export default async function (subscriptionUuid: ResourceUUID, externalId?: string | null): Promise<Subscription> {
    const subscription = getSubscription(subscriptionUuid);
    if (!subscription) {
        throw `subscription ${subscriptionUuid} not found`;
    }
    const { paymentMethod, provider } = getProvider(subscription.payment_method_uuid);
    const id = externalId ?? subscription.external_id;
    if (!id) {
        throw `subscription ${subscription.uuid} has no id at the provider yet`;
    }
    const remote = await provider.getSubscription(paymentMethod, id);
    if (remote.reference && remote.reference !== subscription.uuid) {
        throw `subscription ${remote.external_id} belongs to another subscription of hubsome`;
    }
    if (subscription.config?.plan_id && remote.plan_id && remote.plan_id !== subscription.config.plan_id) {
        // the plan of a running subscription can change at the provider (e.g. a new price) - taken over
        console.log(`[hook/subscription/sync] subscription ${subscription.uuid} moved to plan ${remote.plan_id}`);
    }
    const paidUntilKept = subscription.paid_until ? new Date(subscription.paid_until) : null;
    const paidUntil = remote.paid_until && (!paidUntilKept || remote.paid_until.getTime() >= paidUntilKept.getTime())
        ? remote.paid_until
        : paidUntilKept;
    // an approved subscription at paypal is active right away, the first payment follows
    const status: SubscriptionStatus = remote.status;
    return hook["subscription/update"]({
        uuid: subscription.uuid,
        external_id: remote.external_id,
        status,
        paid_until: paidUntil ? paidUntil.toISOString() : null,
        config: {
            ...(subscription.config ?? {}),
            ...(remote.plan_id ? { plan_id: remote.plan_id } : {}),
            ...(remote.customer_id ? { customer_id: remote.customer_id } : {})
        },
        updated_by: "core"
    });
}
