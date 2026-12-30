import type { BackgroundJob, ResourceUUID } from "@src/types/index.js";

import { cancelBackgroundJob } from "@src/scripts/core/background_job/runner.js";

/**
 * ends a background job that waits, runs or is paused - what its tasks did stays
 */
export default async function (uuid: ResourceUUID): Promise<BackgroundJob> {
    return await cancelBackgroundJob(uuid);
}
