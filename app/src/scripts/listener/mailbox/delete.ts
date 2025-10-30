import type { Context, ListenerTarget, Mailbox, ResourceUUID } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";

type ListenerOptions = {
    uuid: ResourceUUID;
}

export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, hook, getValueFromTarget } = utility;
    client.execute("toggleLoadingOverlay", true);
    try {
        const emailValidation = getValueFromTarget("email", target, "string");
        const { uuid } = options;
        const { email, title } = core.cache.core.getResourceByKey<Mailbox>("mailbox", "uuid", uuid);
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
