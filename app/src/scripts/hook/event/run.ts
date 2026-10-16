import type { EventContext } from "@src/types/index.js";

import { runWithEventContext } from "@src/scripts/hook/event/context.js";

/**
 * runs a callback with an event context: `created_by` names who every event recorded within acts
 * for, `disabled` records none at all - e.g. for a batch import or a migration of an extension
 */
export default async function <T>(
    context: EventContext,
    callback: () => Promise<T> | T
): Promise<T> {
    return await runWithEventContext(context, callback);
}
