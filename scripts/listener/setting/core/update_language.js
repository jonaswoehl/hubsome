import { Init } from "../../../database/setting/core/language.js";

/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, session, hook } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const languageData = new Init();
        languageData.available = [];
        for (const item of target) {
            switch (item.attributes.name) {
                case "country":
                    if (item.value) {
                        for (const uuid of item.value.split(",")) {
                            languageData.available.push(uuid);
                        }
                    }
                    break;
            }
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
