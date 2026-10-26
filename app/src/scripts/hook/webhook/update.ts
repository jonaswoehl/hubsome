import type { Webhook, WebhookUpdate } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";

import { normalizeWebhook } from "./shared.js";

export default async function (webhookData: WebhookUpdate): Promise<Webhook> {
    if (!(await database.webhook.data.get(webhookData.uuid))) {
        throw `can not find webhook with uuid ${webhookData.uuid}`;
    }
    await database.webhook.data.update(normalizeWebhook(webhookData));
    await core.cache.core.updateResource("webhook", webhookData.uuid);
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey<Webhook>("webhook", "uuid", webhookData.uuid);
}
