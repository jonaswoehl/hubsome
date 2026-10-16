import type { Event, EventFilter, ResourceIdentifier, ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";

/**
 * the history of a resource, the newest event first
 */
export default async function (
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID,
    filter?: EventFilter
): Promise<Event[]> {
    const events = await database.event.data.list(resource, resourceUuid, filter);
    return events.map(item => database.event.shared.extend(item));
}
