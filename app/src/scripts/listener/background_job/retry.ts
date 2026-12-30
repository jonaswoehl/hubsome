import type { Context, ListenerTarget, ResourceUUID } from "@src/types/index.js";

import { changeBackgroundJob } from "./shared.js";

/**
 * runs the failed tasks of a background job again (hook `background_job/retry`)
 */
export default async function (target: ListenerTarget[], options: { uuid: ResourceUUID }, utility: Context) {
    await changeBackgroundJob(utility, options.uuid, utility.hook["background_job/retry"]);
}
