import type { Context, ListenerTarget } from "@src/types/index.js";
import { getErrorMessage } from "@src/scripts/shared/status.js";

/**
 * runs a job now (hook `schedule/run`) - Settings → System information. without `extension` it is one of hubsome
 */
export default async function (target: ListenerTarget[], options: { extension?: string; code: string }, utility: Context) {
    const { client, hook, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        await hook["schedule/run"](options.extension || null, options.code);
        client.execute("toggleLoadingOverlay", false);
        client.execute("displayStatusOverlay", "#overlay-status-success", locale.translate("The job {name} was run.", { name: options.code }));
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        const message = getErrorMessage(error);
        client.execute("displayStatusOverlay", "#overlay-status-error", locale.translate("The job {name} failed: {error}", { name: options.code, error: message }));
    }
    client.reload();
}
