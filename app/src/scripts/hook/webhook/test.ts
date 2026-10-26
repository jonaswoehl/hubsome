import type { ResourceUUID, Webhook } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import { deliverTest, type WebhookDeliveryResult } from "@src/scripts/webhook/dispatch.js";

/**
 * sends the test event `webhook.test` to a webhook and returns the delivery result
 */
export default async function (webhookUuid: ResourceUUID, createdBy: ResourceUUID | null = null): Promise<WebhookDeliveryResult> {
    const webhook = core.cache.core.getResourceByKey<Webhook>("webhook", "uuid", webhookUuid);
    return await deliverTest(webhook, createdBy);
}
