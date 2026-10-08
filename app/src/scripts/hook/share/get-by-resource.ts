import type { ResourceIdentifier, ResourceUUID, ShareLink } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";

import { toShareLink } from "./shared.js";

/**
 * the links that are open for a resource
 */
export default async function (
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID
): Promise<ShareLink[]> {
    const shareAll = await database.share.all.getByResource(resource, resourceUuid);
    const links: (ShareLink | null)[] = [];
    for (const item of shareAll) {
        const extended = await database.share.shared.extend(item);
        links.push(await toShareLink(extended))
    }
    return links.filter((item): item is ShareLink => item !== null);
}
