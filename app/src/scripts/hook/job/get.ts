import type { JobRunDetail, ResourceUUID } from "@src/types/index.js";

import { getJobRunDetail } from "@src/scripts/core/job/runner.js";

/**
 * a job with what its steps gave and the first errors - null when there is none
 */
export default async function (uuid: ResourceUUID): Promise<JobRunDetail | null> {
    return await getJobRunDetail(uuid);
}
