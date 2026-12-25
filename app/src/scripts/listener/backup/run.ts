import type { Context, ListenerTarget } from "@src/types/index.js";

import { runWithStatus } from "../shared.js";

/**
 * makes a backup as the plan does, right now (hook `backup/run`)
 */
export default async function (target: ListenerTarget[], options: Record<string, never>, utility: Context) {
    await runWithStatus(utility, async function () {
        const run = await utility.hook["backup/run"]({ created_by: utility.session.getIssuer().uuid });
        if (run?.status === "error") {
            throw run.error ?? "";
        }
        return utility.locale.translate("The backup was made.");
    }, "The backup failed: {error}");
}
