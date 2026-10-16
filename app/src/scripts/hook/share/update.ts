import type { EventHookOptions, ResourceUUID, Share, ShareLink } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";

import { toShareLink } from "./shared.js";
import { getChanges, recordEvent } from "../event/shared.js";

/**
 * changes the name and the message of a share link
 */
export default async function (
    shareUuid: ResourceUUID,
    shareData: Pick<Share, "name" | "message" | "updated_by">,
    options?: EventHookOptions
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
    const change = getChanges(shareCurrent, shareUpdated, ["name", "message"]);
    await recordEvent({
        resource: shareCurrent.resource,
        resource_uuid: shareCurrent.resource_uuid,
        event: "share/update",
        created_by: shareData.updated_by ?? null,
        data: Object.keys(change).length > 0
            ? {
                share_uuid: shareUuid,
                name: shareUpdated.name,
                change
            }
            : null,
        skip_without_data: true
    }, options?.event);
    return link;
}
