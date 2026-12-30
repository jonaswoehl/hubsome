import type { BackgroundJob, ResourceUUID } from "@src/types/index.js";

import { resumeBackgroundJob } from "@src/scripts/core/background_job/runner.js";

/**
 * has a paused background job go on where it was
 */
export default async function (uuid: ResourceUUID): Promise<BackgroundJob> {
    return await resumeBackgroundJob(uuid);
}
