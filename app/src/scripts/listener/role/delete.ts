import type { Context, ListenerTarget, ResourceUUID, Role } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";

type ListenerOptions = {
    uuid: ResourceUUID;
}

export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, hook, getValueFromTarget } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const nameValidation = getValueFromTarget("name", target, "string");
        const { uuid } = options;
        const { name } = core.cache.core.getResourceByKey<Role>("role", "uuid", uuid);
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
