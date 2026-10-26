import type { ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";

import { recordEvent } from "../event/shared.js";
import { createSecret } from "./shared.js";

/**
 * replaces the secret of a webhook - the deliveries are signed with the new one right away
 */
export default async function (webhookUuid: ResourceUUID, updatedBy: ResourceUUID | null = null): Promise<string> {
    if (!(await database.webhook.data.get(webhookUuid))) {
        throw `can not find webhook with uuid ${webhookUuid}`;
    }
    const secret = createSecret();
    await database.webhook.data.updateSecret(webhookUuid, secret, updatedBy);
    await core.cache.core.updateResource("webhook", webhookUuid);
    await core.cache.session.rebuild();
    // the secret is not part of the cached webhook, so the update records no change on its own
    await recordEvent({
        resource: "webhook",
        resource_uuid: webhookUuid,
        event: "update",
        created_by: updatedBy,
        data: { secret_regenerated: true }
    });
    return secret;
}
