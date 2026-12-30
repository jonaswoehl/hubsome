import type { ScheduleJobRun } from "@src/types/index.js";

import { runScheduleJob } from "@src/scripts/core/schedule_job/registry.js";

/**
 * runs a schedule job now, besides its times - resolves when it is done and throws when it failed. `extensionCode` is
 * null for a schedule job of hubsome
 */
export default async function (extensionCode: string | null, code: string): Promise<ScheduleJobRun> {
    return await runScheduleJob(extensionCode, code);
}
