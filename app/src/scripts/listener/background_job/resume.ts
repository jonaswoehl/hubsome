import type { Context, ListenerTarget, ResourceUUID } from "@src/types/index.js";

import { changeBackgroundJob } from "./shared.js";

/**
 * has a paused background job go on (hook `background_job/resume`)
 */
export default async function (target: ListenerTarget[], options: { uuid: ResourceUUID }, utility: Context) {
    await changeBackgroundJob(utility, options.uuid, utility.hook["background_job/resume"]);
}
