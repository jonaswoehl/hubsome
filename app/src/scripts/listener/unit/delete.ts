import type { Context, ListenerTarget, ResourceUUID, Unit } from "@src/types/index.js";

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
        const { name } = core.cache.core.getResourceByKey<Unit>("unit", "uuid", uuid);
        if (nameValidation !== name) {
            throw `name validation input ${nameValidation} not matching name ${name}`;
        }
        await hook["unit/delete"](uuid);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Einheit ${name} erfolgreich gelöscht.`
        );
        client.execute("toggleOverlay", "#overlay-post-create", false);
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Löschen der Einheit: ${error}`
        );
        throw error;
    }
}
