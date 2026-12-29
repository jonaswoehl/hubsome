import type { JobRun, ResourceUUID } from "@src/types/index.js";

import { resumeJob } from "@src/scripts/core/job/runner.js";

/**
 * has a paused job go on where it was
 */
export default async function (uuid: ResourceUUID): Promise<JobRun> {
    return await resumeJob(uuid);
}
