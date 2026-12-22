import type { Context, ListenerTarget, SettingCoreSecurity } from "@src/types/index.js";
import { getErrorMessage } from "@src/scripts/shared/status.js";

/**
 * the content security policy of the backend and the website
 */
export default async function (target: ListenerTarget[], options: Record<string, never>, utility: Context) {
    const { client, session, hook, locale, getValueFromTarget } = utility;
    type Mode = NonNullable<SettingCoreSecurity["csp"]>["backend"];
    try {
        client.execute("toggleLoadingOverlay", true);
        await hook["setting/core/update-csp"]({
            backend: getValueFromTarget<Mode>("csp_backend", target, "string"),
            frontend: getValueFromTarget<Mode>("csp_frontend", target, "string")
        }, session.getIssuer().uuid);
        client.execute("toggleLoadingOverlay", false);
        // the policy comes with the page
        client.reload();
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute("displayStatusOverlay", "#overlay-status-error", locale.translate("Error while updating the settings: {error}", { error: getErrorMessage(error) }));
    }
}
