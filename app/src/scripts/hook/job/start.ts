import type { JobRun, ResourceUUID } from "@src/types/index.js";

import { startJob } from "@src/scripts/core/job/runner.js";
import { getEventContext } from "@src/scripts/hook/event/context.js";

/**
 * starts a job in the background and gives its run right away. `extensionCode` is null for a job of hubsome, `input` a
 * value that can be stored as json. it belongs to `created_by`, by default to the user of the listener or the request
 */
export default async function (
    extensionCode: string | null,
    code: string,
    input?: unknown,
    options?: { created_by?: ResourceUUID | null }
): Promise<JobRun> {
    return await startJob(extensionCode, code, input ?? null, {
        created_by: options?.created_by !== undefined ? options.created_by : getEventContext()?.created_by ?? null
    });
}
