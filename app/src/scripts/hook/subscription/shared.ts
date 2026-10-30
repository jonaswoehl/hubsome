import type { Subscription, SubscriptionStatus } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";

export const subscriptionStatusAll: SubscriptionStatus[] = ["pending", "active", "cancelled", "suspended", "expired"];

export function assertStatus(status: unknown): asserts status is SubscriptionStatus {
    if (!subscriptionStatusAll.includes(status as SubscriptionStatus)) {
        throw `invalid subscription status ${status}; valid are ${subscriptionStatusAll.join(", ")}`;
    }
}

export function getSubscription(uuid: string): Subscription | null {
    return core.cache.core.get<Subscription>("subscription")?.find(item => item.uuid === uuid) ?? null;
}

/** 
 * whether a subscription can still be used: running, or cancelled but paid until a point in the future 
 */
export function isSubscriptionUsable(subscription: Pick<Subscription, "status" | "paid_until">, now = new Date()): boolean {
    switch (subscription.status) {
        case "active":
            return true;
        case "cancelled":
            return subscription.paid_until !== null && new Date(subscription.paid_until).getTime() > now.getTime();
        default:
            return false;
    }
}
