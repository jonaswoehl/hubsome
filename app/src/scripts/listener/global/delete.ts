import type { Context, Global, ListenerTarget, ResourceUUID } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";

type ListenerOptions = {
    uuid: ResourceUUID;
}

export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, hook, getValueFromTarget } = utility;
    client.execute("toggleLoadingOverlay", true);
    try {
        const { uuid } = options;
        const { code, name } = core.cache.core.getResourceByKey<Global>("global", "uuid", uuid);
        const nameValidation = getValueFromTarget("name", target, "string");
        if (nameValidation !== name) {
            throw `name validation input ${nameValidation} not matching code ${code}`;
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
