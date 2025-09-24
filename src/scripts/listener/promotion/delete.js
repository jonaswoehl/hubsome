import { getResourceByKey } from "../../core/cache/core.js";

/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, hook } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid } = options;
        const { title } = getResourceByKey("promotion", "uuid", uuid);
        const { value: titleValidation } = target.find(function (item) {
            return item.attributes.name === "title";
        });
        if (titleValidation !== title) {
            throw `title validation input ${titleValidation} not matching title ${title}`;
        }
        await hook["promotion/delete"](uuid);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Verkaufsaktion ${title} erfolgreich gelöscht.`
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Löschen der Verkaufsaktion: ${error}`
        );
        throw error;
    }
}
