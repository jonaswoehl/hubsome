import type { Context, ListenerTarget } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";

export default async function (target: ListenerTarget[], options: Record<string, any>, utility: Context) {
    const { client, session, hook, getValueFromTarget, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        // what is not submitted stays as it is stored
        const languageData = { ...new database.setting.core.language.Init(), ...(await database.setting.core.language.get()) };
        const countryUuid = getValueFromTarget<string | null>("country", target, "string")?.split(",").filter(Boolean) ?? null;
        if (countryUuid?.length) {
            languageData.available = countryUuid;
        }
        const method = getValueFromTarget<string | null>("language_method", target, "string");
        if (method === "parameter" || method === "session") {
            languageData.method = method;
        }
        await hook["setting/core/update-language"](languageData);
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
            "#overlay-status-error",
            locale.translate("Error while updating the settings: {error}", { error })
        );
    }
}
