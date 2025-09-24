import { verify } from "../../shared/uuid.js";

/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, hook } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { locale } = options;
        const updateArray = [];
        for (const item of target) {
            if (!verify(item.attributes.name)) {
                continue;
            }
            const localeData = {
                uuid: item.attributes.name,
                value: item.value,
                locale
            };
            updateArray.push(localeData);
        }
        await hook["locale/update"](updateArray);
        await client.refresh();
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Übersetzungen erfolgreich aktualisiert.`
        );
        client.execute("toggleLoadingOverlay", false);
    } catch (error) {
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Aktualisieren der Übersetzungen: ${error}`
        );
        client.execute("toggleLoadingOverlay", false);
        throw error;
    }
}
