import type { BackgroundJob, ResourceUUID } from "@src/types/index.js";

import { retryBackgroundJob } from "@src/scripts/core/background_job/runner.js";

/**
 * runs the failed tasks of a background job that ended again
 */
export default async function (uuid: ResourceUUID): Promise<BackgroundJob> {
    return await retryBackgroundJob(uuid);
}
