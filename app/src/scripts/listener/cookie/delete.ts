import type { Context, Cookie, ListenerTarget, ResourceUUID } from "@src/types/index.js";
import core from "@src/scripts/core/index.js";

type ListenerOptions = {
    uuid: ResourceUUID;
}

export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, hook, getValueFromTarget } = utility;
    try {
        const { uuid } = options;
        const nameValidation = getValueFromTarget("name", target, "string");
        const { name } = core.cache.core.getResourceByKey<Cookie>("cookie", "uuid", uuid);
        if (nameValidation !== name) {
            throw `name validation input ${nameValidation} not matching name ${name}}`;
        }
        await hook["cookie/delete"](uuid);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Cookie ${name} erfolgreich gelöscht.`
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Löschen des Cookies: ${error}`
        );
        throw error;
    }
}
