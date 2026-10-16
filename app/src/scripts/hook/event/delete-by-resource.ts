import type { EventSource, ResourceIdentifier, ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";

/**
 * deletes the events of a resource: the ones of `source`, or - passing null - its whole history,
 * including the events of hubsome. hubsome keeps the history of a deleted resource, so this is
 * what removes it along with the resource
 */
export default async function (
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID,
    source: EventSource | null
): Promise<void> {
    await database.event.data.removeByResource(resource, resourceUuid, source);
}
