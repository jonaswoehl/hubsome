import type { Context, ListenerTarget, ResourceUUID } from "@src/types/index.js";

import { runWithStatus } from "../shared.js";

/**
 * writes and deletes a small file at a target (hook `backup/target/test`)
 */
export default async function (target: ListenerTarget[], options: { uuid: ResourceUUID }, utility: Context) {
    await runWithStatus(utility, async function () {
        await utility.hook["backup/target/test"](options.uuid);
        return utility.locale.translate("The target works.");
    }, "The target does not work: {error}");
}
