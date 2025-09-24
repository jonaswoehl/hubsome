import { getResourceByKey } from "../../core/cache/core.js";

/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, hook } = utility;
    client.execute("toggleLoadingOverlay", true);
    try {
        const { value: emailValidation } = target.find(function (item) {
            return item.attributes.name === "email";
        });
        const { uuid } = options;
        const { email, title } = getResourceByKey("mailbox", "uuid", uuid);
        if (emailValidation !== email) {
            throw `email validation input ${emailValidation} not matching email ${email}`;
        }
        await hook["mailbox/delete"](uuid);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Postfach ${title} erfolgreich gelöscht.`
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Löschen des Postfachs: ${error}.`
        );
        throw error;
    }
}
