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
        const { name } = getResourceByKey("tax_rate", "uuid", uuid);
        if (nameValidation !== name) {
            throw `name validation input ${nameValidation} not matching name ${name}`;
        }
        await hook["tax_rate/delete"](uuid);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Steuersatz ${name} erfolgreich gelöscht.`
        );
        client.execute("toggleOverlay", "#overlay-post-create", false);
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Löschen des Steuersatzes: ${error}`
        );
        throw error;
    }
}
