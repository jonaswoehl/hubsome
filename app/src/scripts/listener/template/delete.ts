import type { Context, ListenerTarget, ResourceUUID, Template } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";

type ListenerOptions = {
    uuid: ResourceUUID;
}

export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, hook, getValueFromTarget } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid } = options;
        const nameValidation = getValueFromTarget<string>("name", target, "string");
        const { name } = core.cache.core.getResourceByKey<Template>("template", "uuid", uuid);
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
