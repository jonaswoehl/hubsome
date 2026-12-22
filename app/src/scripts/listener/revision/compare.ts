import type { Context, ListenerTarget } from "@src/types/index.js";

import { getErrorMessage } from "@src/scripts/shared/status.js";
import { showRevisions, type RevisionOptions } from "./shared.js";

/**
 * shows what restoring a version changes, below the version
 */
export default async function (target: ListenerTarget[], options: RevisionOptions, utility: Context) {
    const { client, hook, locale } = utility;
    try {
        await showRevisions(utility, options.resource, options.resource_uuid, { uuid: options.uuid, change: await hook["revision/compare"](options.uuid) });
    } catch (error) {
        client.execute("displayStatusOverlay", "#overlay-status-error", locale.translate("Error while comparing the version: {error}", { error: getErrorMessage(error) }));
        throw error;
    }
}
