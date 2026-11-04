import type { Event, EventSource, EventUpdate, ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";

import { assertEventType } from "./shared.js";

/**
 * changes the type or the data of an event an extension recorded - only the extension named as
 * `source` may change its own events, the ones of hubsome stay as they were recorded
 */
export default async function (
    uuid: ResourceUUID,
    eventData: EventUpdate,
    source: EventSource
): Promise<Event> {
    const eventCurrent = await database.event.data.get(uuid);
    if (!eventCurrent) {
        throw `event with uuid ${uuid} not found`;
    }
    if (source === "core" || eventCurrent.source !== source) {
        throw `event with uuid ${uuid} does not belong to ${source}`;
    }
    if (eventData.event !== undefined) {
        assertEventType(eventData.event);
    }
    const { data } = eventData;
    if (data !== undefined && data !== null && (typeof data !== "object" || Array.isArray(data))) {
        throw "the data of an event has to be an object";
    }
    await database.event.data.update(uuid, eventData);
    const eventUpdated = await database.event.data.get(uuid);
    if (!eventUpdated) {
        throw `event with uuid ${uuid} not found`;
    }
    return database.event.shared.extend(eventUpdated);
}
