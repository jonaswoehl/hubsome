import type { ScheduleStatus } from "@src/types/index.js";

import { getSchedule } from "@src/scripts/core/schedule/registry.js";

/**
 * the jobs run at set times - those of hubsome (`source` `core`) and those of the extensions (`utility.schedule`): when
 * each runs next and how its last run on this instance ended
 */
export default async function (): Promise<ScheduleStatus[]> {
    return getSchedule();
}
