import type { Context, ListenerTarget } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";

export default async function (target: ListenerTarget[], options: Record<string, any>, utility: Context) {
    const { client, session, hook, getValueFromTarget } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const languageData = new database.setting.core.language.Init();
        const countryUuid = getValueFromTarget<string | null>("country", target, "string")?.split(",") ?? null;
        // only overwrite the default language, if a language was set
        if (countryUuid) {
            languageData.available = countryUuid;
        }
        await hook["setting/core/update-language"](languageData);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            "Einstellungen erfolgreich aktualisiert."
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Aktualisieren der Einstellungen: ${error}`
        );
    }
}
