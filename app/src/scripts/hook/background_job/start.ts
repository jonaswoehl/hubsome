import type { BackgroundJob, ResourceUUID } from "@src/types/index.js";

import { startBackgroundJob } from "@src/scripts/core/background_job/runner.js";
import { getEventContext } from "@src/scripts/hook/event/context.js";

/**
 * starts a background job and gives it right away. `extensionCode` is null for a background job of hubsome, `input` a
 * value that can be stored as json. it belongs to `created_by`, by default to the user of the listener or the request
 */
export default async function (
    extensionCode: string | null,
    code: string,
    input?: unknown,
    options?: { created_by?: ResourceUUID | null }
): Promise<BackgroundJob> {
    return await startBackgroundJob(extensionCode, code, input ?? null, {
        created_by: options?.created_by !== undefined ? options.created_by : getEventContext()?.created_by ?? null
    });
}
