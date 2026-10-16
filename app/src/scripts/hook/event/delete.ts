import type { EventSource, ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";

/**
 * deletes an event an extension recorded - only the extension named as `source` may delete its own
 * events. to remove the history of a resource as a whole, see `event/delete-by-resource`
 */
export default async function (
    uuid: ResourceUUID,
    source: EventSource
): Promise<void> {
    const eventCurrent = await database.event.data.get(uuid);
    if (!eventCurrent) {
        throw `event with uuid ${uuid} not found`;
    }
    if (source === "core" || eventCurrent.source !== source) {
        throw `event with uuid ${uuid} does not belong to ${source}`;
    }
    await database.event.data.remove(uuid);
}
