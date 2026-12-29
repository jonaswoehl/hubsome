import type { Context, ListenerTarget, ResourceUUID } from "@src/types/index.js";

import { changeJob } from "./shared.js";

/**
 * runs the failed steps of a job again (hook `job/retry`)
 */
export default async function (target: ListenerTarget[], options: { uuid: ResourceUUID }, utility: Context) {
    await changeJob(utility, options.uuid, utility.hook["job/retry"]);
}
