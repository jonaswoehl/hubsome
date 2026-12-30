import type { BackgroundJobDetail, ResourceUUID } from "@src/types/index.js";

import { getBackgroundJobDetail } from "@src/scripts/core/background_job/runner.js";

/**
 * a background job with what its tasks gave and the first errors - null when there is none
 */
export default async function (uuid: ResourceUUID): Promise<BackgroundJobDetail | null> {
    return await getBackgroundJobDetail(uuid);
}
