import { getResourceByKey } from "../../core/cache/core.js";

/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, hook } = utility;
    client.execute("toggleLoadingOverlay", true);
    try {
        const { uuid } = options;
        const { code } = getResourceByKey("global", "uuid", uuid);
        const { value: codeValidation } = target.find(function (item) {
            return item.attributes.name === "name";
        });
        if (codeValidation !== name) {
            throw `name validation input ${codeValidation} not matching code ${code}`;
        }
        await hook["global/delete"](uuid);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Variable ${name} erfolgreich gelöscht.`
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Löschen der Variable: ${error}.`
        );
    }
}
