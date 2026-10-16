import type { EventContext } from "@src/types/index.js";

import { AsyncLocalStorage } from "async_hooks";

/**
 * who the hooks called within one listener or api request act for - set where the session issuer is
 * known (socket/connection.ts, routes/api/index.ts), so a hook that carries no `created_by` of its
 * own (e.g. every delete) still records who triggered it
 */
const storage = new AsyncLocalStorage<EventContext>();

export function getEventContext(): EventContext | undefined {
    return storage.getStore();
}

/**
 * runs a callback with an event context, which is merged into the one it is called within
 */
export function runWithEventContext<T>(context: EventContext, callback: () => T): T {
    return storage.run({ 
        ...storage.getStore(), 
        ...context 
    }, callback);
}
