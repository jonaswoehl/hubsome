import type { JobRun, JobRunFilter } from "@src/types/index.js";

import { listJobRun } from "@src/scripts/core/job/runner.js";

/**
 * the jobs in the background, the newest first - those that ended are kept for some days
 */
export default async function (filter?: JobRunFilter): Promise<JobRun[]> {
    return await listJobRun(filter);
}
