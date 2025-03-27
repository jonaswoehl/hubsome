import { getResourceByKey } from "../../core/cache/core.js";

/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, hook } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid } = options;
        const { value: fullNameValidation } = target.find(function (item) {
            return item.attributes.name === "full_name";
        });
        const { first_name, last_name } = getResourceByKey(
            "advisor",
            "uuid",
            uuid
        );
        if (fullNameValidation !== `${first_name} ${last_name}`) {
            throw `full name validation input ${fullNameValidation} not matching full name ${first_name} ${last_name}}`;
        }
        await hook["advisor/delete"](uuid);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Berater ${first_name} ${last_name} erfolgreich gelöscht.`
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Löschen des Beraters: ${error}`
        );
        throw error;
    }
}
