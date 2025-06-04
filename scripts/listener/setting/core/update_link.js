import { Init } from "../../../database/setting/core/link.js";

/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, hook } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const linkData = new Init();
        for (const item of target) {
            switch (item.attributes.name) {
                case "root_name":
                    linkData.root.name = item.value;
                    break;
                case "root_url":
                    linkData.root.url = item.value;
                    break;
                case "backend_namespace":
                    linkData.backend.namespace = item.value;
                    break;
            }
        }
        await hook["setting/core/update-link"](linkData);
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
