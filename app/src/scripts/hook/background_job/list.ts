import type { BackgroundJob, BackgroundJobFilter } from "@src/types/index.js";

import { listBackgroundJob } from "@src/scripts/core/background_job/runner.js";

/**
 * the background jobs, the newest first - those that ended are kept for some days
 */
export default async function (filter?: BackgroundJobFilter): Promise<BackgroundJob[]> {
    return await listBackgroundJob(filter);
}
