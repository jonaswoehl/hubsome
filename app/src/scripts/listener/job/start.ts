import type { Context, ListenerTarget } from "@src/types/index.js";

import { getJob } from "@src/scripts/core/job/registry.js";
import { isJobStartAllowed } from "@src/scripts/view/job.js";
import { runWithStatus } from "../shared.js";
import { refreshJobView } from "./shared.js";

/**
 * starts a job of an extension by hand, one that is declared `manual` (hook `job/start`)
 */
export default async function (target: ListenerTarget[], options: { extension: string; code: string }, utility: Context) {
    const { hook, locale, session } = utility;
    await runWithStatus(utility, async function () {
        const entry = getJob(options.extension || null, options.code);
        const userUuid = session.getIssuer().uuid;
        if (!entry.definition.manual || !isJobStartAllowed(userUuid, entry)) {
            throw locale.translate("Your role does not allow to start this job.");
        }
        await hook["job/start"](entry.extension, entry.definition.code, null, { created_by: userUuid });
        await refreshJobView(utility);
        return null;
    }, "The job could not be started: {error}", { refresh: false });
}
