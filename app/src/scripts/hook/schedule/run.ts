import type { ScheduleRun } from "@src/types/index.js";

import { runSchedule } from "@src/scripts/core/schedule/registry.js";

/**
 * runs a job now, besides its times - resolves when it is done and throws when it failed. `extensionCode` is null for a
 * job of hubsome
 */
export default async function (extensionCode: string | null, code: string): Promise<ScheduleRun> {
    return await runSchedule(extensionCode, code);
}
