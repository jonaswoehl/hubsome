import type { ResourceIdentifier, ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import hook from "@src/scripts/hook/index.js";

/**
 * deletes every link to a resource - to be called when the resource itself is deleted
 */
export default async function (
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID
): Promise<void> {
    for (const item of await database.share.all.getByResource(resource, resourceUuid)) {
        await hook["share/delete"](item.uuid);
    }
}
