import type { Context, ListenerTarget, SettingCoreSecurity } from "@src/types/index.js";

import { runWithStatus } from "../../shared.js";

/**
 * the content security policy of the backend and the website
 */
export default async function (target: ListenerTarget[], options: Record<string, never>, utility: Context) {
    const { client, session, hook, getValueFromTarget } = utility;
    type Mode = NonNullable<SettingCoreSecurity["csp"]>["backend"];
    await runWithStatus(utility, async function () {
        await hook["setting/core/update-csp"]({
            backend: getValueFromTarget<Mode>("csp_backend", target, "string"),
            frontend: getValueFromTarget<Mode>("csp_frontend", target, "string")
        }, session.getIssuer().uuid);
        return null;
    }, "Error while updating the settings: {error}", { refresh: false });
    // the policy comes with the page
    client.reload();
}
