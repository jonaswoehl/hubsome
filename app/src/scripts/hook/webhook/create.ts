import type { Webhook, WebhookInsert } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import shared from "@src/scripts/shared/index.js";

import { createSecret, normalizeWebhook } from "./shared.js";

export default async function (webhookData: WebhookInsert): Promise<Webhook> {
    const uuid = shared.uuid.create();
    await database.webhook.data.create({
        ...normalizeWebhook(webhookData),
        uuid,
        secret: createSecret()
    });
    await core.cache.core.addResource("webhook", uuid);
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey<Webhook>("webhook", "uuid", uuid);
}
