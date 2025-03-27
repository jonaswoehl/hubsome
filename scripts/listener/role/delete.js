import { getResourceByKey } from "../../core/cache/core.js";

/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, hook } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { value: nameValidation } = target.find(function (item) {
            return item.attributes.name === "name";
        });
        const { uuid } = options;
        const { name } = getResourceByKey("role", "uuid", uuid);
        if (nameValidation !== name) {
            throw `slug validation input ${nameValidation} not matching name ${name}`;
        }
        await hook["role/delete"](uuid);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Rolle ${name} erfolgreich gelöscht.`
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Löschen der Rolle: ${error}`
        );
        throw error;
    }
}
