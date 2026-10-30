import type { Subscription, SubscriptionInsert } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import { assertStatus, getSubscription } from "./shared.js";

/**
 * records a subscription - `subscription/start` creates one for a subscriber, this is the plain
 * record (e.g. for an import)
 */
export default async function (subscriptionData: SubscriptionInsert): Promise<Subscription> {
    assertStatus(subscriptionData.status ?? "pending");
    if (!subscriptionData.payment_method_uuid || !subscriptionData.article_uuid || !subscriptionData.resource || !subscriptionData.resource_uuid) {
        throw "a subscription needs a payment method, an article and a subscriber (resource and resource_uuid)";
    }
    if (subscriptionData.external_id && await database.subscription.data.getByExternalId(subscriptionData.payment_method_uuid, subscriptionData.external_id)) {
        throw `subscription ${subscriptionData.external_id} exists already`;
    }
    const uuid = await database.subscription.data.create(subscriptionData);
    await core.cache.core.addResource("subscription", uuid);
    await core.cache.session.rebuild("backend");
    return getSubscription(uuid)!;
}
