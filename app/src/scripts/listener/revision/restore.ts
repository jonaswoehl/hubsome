import type { Context, ListenerTarget } from "@src/types/index.js";

import { getErrorMessage } from "@src/scripts/shared/status.js";
import { type RevisionOptions } from "./shared.js";

/**
 * brings a version back - the state before it stays a version as well
 */
export default async function (target: ListenerTarget[], options: RevisionOptions, utility: Context) {
    const { client, hook, session, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        await hook["revision/restore"](options.uuid, { updated_by: session.getIssuer().uuid });
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute("displayStatusOverlay", "#overlay-status-success", locale.translate("The version was restored."));
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute("displayStatusOverlay", "#overlay-status-error", locale.translate("Error while restoring the version: {error}", { error: getErrorMessage(error) }));
        throw error;
    }
}
