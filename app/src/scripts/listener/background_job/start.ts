import type { Context, ListenerTarget } from "@src/types/index.js";

import { getBackgroundJobEntry } from "@src/scripts/core/background_job/registry.js";
import { isBackgroundJobStartAllowed } from "@src/scripts/view/background_job.js";
import { runWithStatus } from "../shared.js";
import { refreshBackgroundJobView } from "./shared.js";

/**
 * starts a background job of an extension by hand, one that is declared `manual` (hook `background_job/start`)
 */
export default async function (target: ListenerTarget[], options: { extension: string; code: string }, utility: Context) {
    const { hook, locale, session } = utility;
    await runWithStatus(utility, async function () {
        const entry = getBackgroundJobEntry(options.extension || null, options.code);
        const userUuid = session.getIssuer().uuid;
        if (!entry.definition.manual || !isBackgroundJobStartAllowed(userUuid, entry)) {
            throw locale.translate("Your role does not allow to start this background job.");
        }
        await hook["background_job/start"](entry.extension, entry.definition.code, null, { created_by: userUuid });
        await refreshBackgroundJobView(utility);
        return null;
    }, "The background job could not be started: {error}", { refresh: false });
}
