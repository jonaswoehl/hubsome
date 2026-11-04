import type { Subscription, SubscriptionRaw } from "@types";

import database from "@src/scripts/database/index.js";

/**
 * names the payment method and the article of a subscription - only what the backend shows, the config of
 * the payment method (its keys) stays out of the subscription
 */
export async function extend(subscriptionItem: SubscriptionRaw): Promise<Subscription> {
    const item = subscriptionItem as SubscriptionRaw & Subscription;
    item._resource = "subscription";
    const paymentMethod = await database.payment_method.data.get(item.payment_method_uuid);
    item.payment_method = paymentMethod
        ? { uuid: paymentMethod.uuid, code: paymentMethod.code, name: paymentMethod.name, type: paymentMethod.type }
        : null;
    const article = await database.article.data.get(item.article_uuid);
    item.article = article ? { uuid: article.uuid, name: article.name } : null;
    return item as Subscription;
}

/** member access rules (of an admin or an extension) may open it to members - see scripts/shared/visibility.ts */
export const memberAccessAllowed = true;
