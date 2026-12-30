import type { Context, ListenerTarget } from "@src/types/index.js";

import { assertFileName } from "@src/scripts/file/utility.js";
import { completeCreate, runWithStatus } from "../shared.js";

/**
 * creates a backup as a background job - the list is shown anew once it is done, see backup/index
 */
export default async function (target: ListenerTarget[], options: Record<string,any>, utility: Context) {
    const { client, hook, session, getValueFromTarget } = utility;
    await runWithStatus(utility, async function () {
        const name = getValueFromTarget<string | null>("name", target, "string");
        // the name of its file - refused here, while the form is still open
        if (name) {
            assertFileName(name);
        }
        await hook["background_job/start"](null, "backup", { name }, { created_by: session.getIssuer().uuid });
        await completeCreate(client, "backup");
        return null;
    }, "Error while creating the backup: {error}", { refresh: false });
}
