import type { ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";

/**
 * deletes a webhook along with the log of its deliveries
 */
export default async function (webhookUuid: ResourceUUID): Promise<void> {
    if (!(await database.webhook.data.get(webhookUuid))) {
        throw `can not find webhook with uuid ${webhookUuid}`;
    }
    await database.webhook_delivery.all.removeByWebhook(webhookUuid);
    await database.webhook.data.remove(webhookUuid);
    await core.cache.core.initializeResource("webhook");
    await core.cache.session.rebuild();
}
