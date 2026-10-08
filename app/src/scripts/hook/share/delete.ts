import type { ResourceUUID } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";

/**
 * deletes a share together with its token, which makes the link stop working at once
 */
export default async function (shareUuid: ResourceUUID): Promise<void> {
    const shareData = await database.share.data.get(shareUuid);
    if (!shareData) {
        throw `share with uuid ${shareUuid} not found`;
    }
    const tokenData = await database.token.data.get(shareData.token_uuid);
    if (tokenData) {
        await database.token.data.destroy(tokenData.resource, tokenData.token);
    }
    await database.share.data.remove(shareUuid);
    await core.cache.core.initializeResource("share");
}
