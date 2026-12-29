import type { Context, ListenerTarget } from "@src/types/index.js";

import { runWithStatus } from "../shared.js";

/**
 * makes a backup as the plan does, right now - as a job in the background (hook `backup/run`)
 */
export default async function (target: ListenerTarget[], options: Record<string, never>, utility: Context) {
    await runWithStatus(utility, async function () {
        await utility.hook["job/start"](null, "backup-plan", null, { created_by: utility.session.getIssuer().uuid });
        return null;
    }, "The backup failed: {error}", { refresh: false });
}
