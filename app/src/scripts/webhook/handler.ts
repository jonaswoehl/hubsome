import type { EventHandler, EventRaw } from "@src/types/index.js";

import { getEventKey, isSubscribed, subscriptionPattern } from "./catalog.js";

/**
 * the in-process side of the events hubsome records: extensions subscribe to them with
 * `utility.event.on(pattern, handler)` in their `init`, and are called after an event was recorded - the
 * same events and the same patterns as the outgoing webhooks (e.g. `subscription.update`, `order.*`, `*`).
 *
 * a handler runs in the background: the hook that recorded the event does not wait for it and is never
 * failed by it. it is not retried either - what must not get lost belongs into hubsome itself, a handler
 * only derives what its extension needs from it. the registrations are cleared on every boot, before the
 * extensions are initialized again
 */

interface EventHandlerRegistered {
    extension_code: string;
    pattern: string;
    handler: EventHandler;
}

const handlerRegistered: EventHandlerRegistered[] = [];

export function registerEventHandler(extensionCode: string, pattern: string, handler: EventHandler): void {
    if (typeof pattern !== "string" || !subscriptionPattern.test(pattern)) {
        throw `invalid event pattern ${pattern} - an event key (e.g. "order.create"), a prefix with a wildcard (e.g. "order.*") or "*"`;
    }
    if (typeof handler !== "function") {
        throw "an event handler has to be a function";
    }
    handlerRegistered.push({ extension_code: extensionCode, pattern, handler });
}

export function clearEventHandlerRegistered(): void {
    handlerRegistered.length = 0;
}

/** calls every handler subscribed to the event - each on its own, an error is logged and ends only that one */
export function runEventHandler(event: EventRaw): void {
    if (handlerRegistered.length === 0) {
        return;
    }
    const eventKey = getEventKey(event);
    for (const item of handlerRegistered) {
        if (!isSubscribed([item.pattern], eventKey)) {
            continue;
        }
        Promise.resolve()
            .then(() => item.handler(event))
            .catch(function (error) {
                console.error(`[scripts/webhook/handler] handler of extension ${item.extension_code} for ${eventKey} failed`, error);
            });
    }
}
