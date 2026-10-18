import type { EventHookOptions, ResourceIdentifier, ResourceUUID, Setting, ShareLink } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";
import shared from "@src/scripts/shared/index.js";

import { toShareLink } from "./shared.js";
import { recordEvent } from "../event/shared.js";

/**
 * creates a public link to a resource that can be opened without being signed in
 */
export default async function (shareData: {
    resource: ResourceIdentifier;
    resource_uuid: ResourceUUID;
    created_by?: ResourceUUID | null;
    name?: string | null;
    message?: string | null;
    expires_at?: Date | null;
}, options?: EventHookOptions): Promise<ShareLink> {
    const setting = core.cache.core.get<Setting>("setting");
    const shareUuid = shared.uuid.create();
    const expiresAt = shareData.expires_at ?? null;
    const tokenUuid = await database.token.data.create({
        resource: "share",
        resource_uuid: shareUuid,
        type: "share",
        token: shared.token.create(setting.core.security.token.length),
        ...(expiresAt ? { expires_at: expiresAt } : {})
    });
    await database.share.data.create({
        uuid: shareUuid,
        // the column is required, a link without a name of its own is named after what it shares
        name: (shareData.name || shareData.resource).slice(0, 50),
        resource: shareData.resource,
        resource_uuid: shareData.resource_uuid,
        ...(shareData.message ? { message: shareData.message } : {}),
        token_uuid: tokenUuid,
        created_by: shareData.created_by,
        expires_at: expiresAt
    });
    await core.cache.core.initializeResource("share");
    const shareCreated = await database.share.data.get(shareUuid);
    if (!shareCreated) {
        throw `can not find share with uuid ${shareUuid}`;
    }
    const extended = await database.share.shared.extend(shareCreated);
    const link = await toShareLink(extended);
    if (!link) {
        throw `unable to create link for share with uuid ${shareUuid}`
    }
    // recorded on what was shared, as that is whose history it is part of
    await recordEvent({
        resource: shareData.resource,
        resource_uuid: shareData.resource_uuid,
        event: "share/create",
        // otherwise the one of the event context
        ...(shareData.created_by ? { created_by: shareData.created_by } : {}),
        data: {
            share_uuid: shareUuid,
            name: shareCreated.name,
            expires_at: expiresAt
        }
    }, options?.event);
    return link;
}
