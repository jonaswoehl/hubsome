import type { ResourceIdentifier, ResourceUUID, Revision } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";

/**
 * the versions of an item (a page, a post, a template, an item of a custom resource), the latest first - the first one is what the item is now, unless it changed while no versions were kept
 */
export default async function (resource: ResourceIdentifier, resourceUuid: ResourceUUID): Promise<Revision[]> {
    return await database.revision.data.list(resource, resourceUuid) as Revision[];
}
