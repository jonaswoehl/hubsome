import type { ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import { handleOnDelete } from "@src/scripts/hook/shared/on-delete.js";

/**
 * deletes the record of a subscription - the subscription at the provider stays, cancel it first
 * (`subscription/cancel`). its orders and payments stay as well
 */
export default async function (subscriptionUuid: ResourceUUID): Promise<void> {
    await handleOnDelete("subscription", subscriptionUuid);
    await database.subscription.data.remove(subscriptionUuid);
    await core.cache.core.initializeResource("subscription");
    await core.cache.session.rebuild("backend");
}
