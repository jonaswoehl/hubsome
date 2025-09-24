import type { EventRaw, Event } from "@src/types/index.js";

export function extend(eventData: EventRaw): Event {
    eventData._resource = "event";
    return eventData as Event;
}
