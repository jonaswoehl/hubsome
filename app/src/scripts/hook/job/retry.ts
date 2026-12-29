import type { JobRun, ResourceUUID } from "@src/types/index.js";

import { retryJob } from "@src/scripts/core/job/runner.js";

/**
 * runs the failed steps of a job that ended again
 */
export default async function (uuid: ResourceUUID): Promise<JobRun> {
    return await retryJob(uuid);
}
