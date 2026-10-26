import type { Event, EventInsert } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import webhook from "@src/scripts/webhook/index.js";

import { eventColumnLength } from "./shared.js";

/**
 * records an event of a resource.
 *
 * hubsome records its own events when the matching hooks are called - this is for the events an
 * extension records on its own. `source` names the extension, which the event type then belongs to
 */
export default async function (eventData: EventInsert): Promise<Event> {
    const { resource, resource_uuid, event, source = "core", data } = eventData;
    if (!resource || !resource_uuid) {
        throw "an event requires the resource and the uuid it happened to";
    }
    if (!event || event.length > eventColumnLength) {
        throw `an event type requires between 1 and ${eventColumnLength} characters`;
    }
    if (!source || source.length > eventColumnLength) {
        throw `an event source requires between 1 and ${eventColumnLength} characters`;
    }
    if (data !== undefined && data !== null && (typeof data !== "object" || Array.isArray(data))) {
        throw "the data of an event has to be an object";
    }
    const uuid = await database.event.data.create({ ...eventData, source });
    const eventCreated = await database.event.data.get(uuid);
    if (!eventCreated) {
        throw `event with uuid ${uuid} not found`;
    }
    webhook.dispatch.dispatchEvent(eventCreated);
    return database.event.shared.extend(eventCreated);
}
