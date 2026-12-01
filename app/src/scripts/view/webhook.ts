import type { ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import { getEventCatalog, getEventCatalogKeys } from "@src/scripts/webhook/catalog.js";

/** what the edit page of a webhook shows besides the cache */
export async function getWebhookEditView(webhookUuid: ResourceUUID) {
    const webhook = await database.webhook.data.get(webhookUuid);
    const catalogKeys = getEventCatalogKeys();
    return {
        webhook_event_catalog: getEventCatalog(),
        // the subscribed keys that are not part of the catalog, e.g. the events of an extension
        webhook_event_custom: (webhook?.event ?? [])
            .filter(key => key !== "*" && !key.endsWith(".*") && !catalogKeys.includes(key))
            .join(", "),
        webhook_delivery: await database.webhook_delivery.all.getByWebhook(webhookUuid, 25)
    };
}
