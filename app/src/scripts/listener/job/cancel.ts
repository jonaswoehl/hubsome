import type { Context, ListenerTarget, ResourceUUID } from "@src/types/index.js";

import { changeJob } from "./shared.js";

/**
 * ends a job - what its steps did stays (hook `job/cancel`)
 */
export default async function (target: ListenerTarget[], options: { uuid: ResourceUUID }, utility: Context) {
    await changeJob(utility, options.uuid, utility.hook["job/cancel"]);
}
