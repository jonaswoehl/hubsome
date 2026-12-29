import type { Context, ListenerTarget, ResourceUUID } from "@src/types/index.js";

import { changeJob } from "./shared.js";

/**
 * has a paused job go on (hook `job/resume`)
 */
export default async function (target: ListenerTarget[], options: { uuid: ResourceUUID }, utility: Context) {
    await changeJob(utility, options.uuid, utility.hook["job/resume"]);
}
