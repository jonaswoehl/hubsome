import type { ScheduleJobStatus } from "@src/types/index.js";

import { listScheduleJob } from "@src/scripts/core/schedule_job/registry.js";

/**
 * the schedule jobs run at set times - those of hubsome (`source` `core`) and those of the extensions
 * (`utility.scheduleJob.register`): when each runs next and how its last run on this instance ended
 */
export default async function (): Promise<ScheduleJobStatus[]> {
    return listScheduleJob();
}
