import type { Context, ListenerTarget } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";

export default async function (target: ListenerTarget[], options: Record<string, any>, utility: Context) {
    const { client, hook, getValueFromTarget, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const socialData = new database.setting.core.social.Init();
        socialData.facebook.url = getValueFromTarget("facebook", target, "string");
        socialData.linkedin.url = getValueFromTarget("linkedin", target, "string");
        socialData.website.url = getValueFromTarget("website", target, "string");
        await hook["setting/core/update-social"](socialData);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Settings updated successfully.")
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Error while updating the settings: {error}", { error })
        );
    }
}
