import type { ResourceUUID, Share, ShareLink } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";

import { toShareLink } from "./shared.js";

/**
 * changes the name and the message of a share link
 */
export default async function (
    shareUuid: ResourceUUID,
    shareData: Pick<Share, "name" | "message" | "updated_by">
): Promise<ShareLink> {
    const shareCurrent = await database.share.data.get(shareUuid);
    if (!shareCurrent) {
        throw `share with uuid ${shareUuid} not found`;
    }
    await database.share.data.update(shareUuid, {
        name: (shareData.name?.trim() || shareCurrent.name).slice(0, 50),
        message: shareData.message === undefined
            ? shareCurrent.message
            : (shareData.message?.trim() || null),
        updated_by: shareData.updated_by
    });
    await core.cache.core.initializeResource("share");
    const shareUpdated = await database.share.data.get(shareUuid);
    if (!shareUpdated) {
        throw `can not find share with uuid ${shareUuid}`;
    }
    const extended = await database.share.shared.extend(shareUpdated);
    const link = await toShareLink(extended);
    if (!link) {
        throw `unable to create link for share with uuid ${shareUuid}`;
    }
    return link;
}
