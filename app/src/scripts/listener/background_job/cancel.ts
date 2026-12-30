import type { Context, ListenerTarget, ResourceUUID } from "@src/types/index.js";

import { changeBackgroundJob } from "./shared.js";

/**
 * ends a background job - what its tasks did stays (hook `background_job/cancel`)
 */
export default async function (target: ListenerTarget[], options: { uuid: ResourceUUID }, utility: Context) {
    await changeBackgroundJob(utility, options.uuid, utility.hook["background_job/cancel"]);
}
