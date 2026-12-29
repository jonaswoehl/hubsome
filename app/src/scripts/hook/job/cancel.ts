import type { JobRun, ResourceUUID } from "@src/types/index.js";

import { cancelJob } from "@src/scripts/core/job/runner.js";

/**
 * ends a job that waits, runs or is paused - what its steps did stays
 */
export default async function (uuid: ResourceUUID): Promise<JobRun> {
    return await cancelJob(uuid);
}
