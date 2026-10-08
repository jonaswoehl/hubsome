import type { ResourceBase, ShareLink } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";
import shared from "@src/scripts/shared/index.js";

import { toShareLink } from "./shared.js";

/**
 * resolves the token of a share link into the share and the resource it opens
 */
export default async function (token: string): Promise<{
    share: ShareLink;
    data: ResourceBase | null;
}> {
    const tokenData = await database.token.data.getValid(token, "share");
    if (!tokenData || tokenData.resource !== "share") {
        throw new shared.status.Status(404);
    }
    const shareData = await database.share.data.get(tokenData.resource_uuid);
    if (!shareData) {
        throw new shared.status.Status(404);
    }
    const shareExtended = await database.share.shared.extend(shareData);
    const link = await toShareLink(shareExtended);
    if (!link) {
        throw new shared.status.Status(404);
    }
    if (shareExtended.resource === "file") {
        return { share: link, data: null };
    }
    const data = core.cache.core
        .get<ResourceBase>(shareExtended.resource)
        ?.find(item => item.uuid === shareExtended.resource_uuid) ?? null;
    if (!data) {
        throw new shared.status.Status(404);
    }
    return { share: link, data };
}
