import { Init } from "../../../database/setting/core/social.js";

/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, session, hook } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const socialData = new Init();
        for (const item of target) {
            switch (item.attributes.name) {
                case "facebook":
                    socialData.facebook.url = item.value;
                    break;
                case "linkedin":
                    socialData.linkedin.url = item.value;
                    break;
                case "website":
                    socialData.website.url = item.value;
                    break;
            }
        }
        await hook["setting/core/update-social"](socialData);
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
            "#overlay-status-success",
            `Fehler beim Aktualisieren der Einstellungen: ${error}`
        );
    }
}
