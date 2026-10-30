import type { ResourceUUID, Subscription } from "@src/types/index.js";

import hook from "@src/scripts/hook/index.js";
import { getProvider } from "./provider.js";
import { getSubscription } from "./shared.js";

/**
 * cancels a subscription at its provider: no further payments, what was paid stays usable until
 * `paid_until` (status `cancelled`). `immediately` ends it right away where the provider can (stripe), the
 * status is `expired` then. a subscription that never reached the provider just expires
 */
export default async function (
    subscriptionUuid: ResourceUUID,
    option: { 
        immediately?: boolean; 
        reason?: string; 
        updated_by?: string | null 
    } = {}
): Promise<Subscription> {
    const subscription = getSubscription(subscriptionUuid);
    if (!subscription) {
        throw `subscription ${subscriptionUuid} not found`;
    }
    if (subscription.status === "expired") {
        return subscription;
    }
    if (subscription.external_id && subscription.status !== "cancelled") {
        const { paymentMethod, provider } = getProvider(subscription.payment_method_uuid);
        await provider.cancel(paymentMethod, subscription.external_id, {
            immediately: Boolean(option.immediately),
            reason: option.reason ?? "cancelled"
        });
    }
    const ended = option.immediately || !subscription.external_id;
    return hook["subscription/update"]({
        uuid: subscription.uuid,
        status: ended ? "expired" : "cancelled",
        ...(ended ? { paid_until: subscription.paid_until && new Date(subscription.paid_until).getTime() < Date.now() ? new Date(subscription.paid_until).toISOString() : new Date().toISOString() } : {}),
        updated_by: option.updated_by ?? "core"
    });
}
