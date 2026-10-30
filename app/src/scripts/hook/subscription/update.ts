import type { Subscription, SubscriptionUpdate } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import { assertStatus, getSubscription } from "./shared.js";

/**
 * changes the state of a subscription in hubsome - the ones left out keep their value. it does not reach
 * the provider: to end a subscription there, see `subscription/cancel`
 */
export default async function (subscriptionData: SubscriptionUpdate): Promise<Subscription> {
    const current = getSubscription(subscriptionData.uuid);
    if (!current) {
        throw `subscription ${subscriptionData.uuid} not found`;
    }
    if (subscriptionData.status !== undefined) {
        assertStatus(subscriptionData.status);
    }
    await database.subscription.data.update(subscriptionData);
    await core.cache.core.updateResource("subscription", current.uuid);
    await core.cache.session.rebuild("backend");
    return getSubscription(current.uuid)!;
}
