import { getResourceByKey } from "../../core/cache/core.js";

/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, hook } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid } = options;
        const { value: nameValidation } = target.find(function (item) {
            return item.attributes.name === "name";
        });
        const { name } = getResourceByKey("template", "uuid", uuid);
        if (nameValidation !== name) {
            throw `code validation input ${nameValidation} not matching name ${name}`;
        }
        await hook["template/delete"](uuid);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Vorlage ${name} erfolgreich gelöscht.`
        );
        client.execute("toggleOverlay", "#overlay-template-delete", false);
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Löschen der Vorlage: ${error}`
        );
        throw error;
    }
}
