import { Init } from "../../../database/setting/core/brand.js";

/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, hook } = utility;
    try {
        const brandData = new Init();
        for (const item of target) {
            switch (item.attributes.name) {
                case "business":
                    brandData.business.uuid = item.value;
                    break;
            }
        }
        await hook["setting/core/update-brand"](brandData);
        await client.refresh();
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
