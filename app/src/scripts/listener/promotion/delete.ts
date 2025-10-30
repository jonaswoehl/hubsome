import type { Context, ListenerTarget, Promotion, ResourceUUID } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";

type ListenerOptions = {
    uuid: ResourceUUID;
}

export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, hook, getValueFromTarget } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid } = options;
        const { title } = core.cache.core.getResourceByKey<Promotion>("promotion", "uuid", uuid);
        const titleValidation = getValueFromTarget<string>("title", target, "string");
        if (titleValidation !== title) {
            throw `title validation input ${titleValidation} not matching title ${title}`;
        }
        await hook["promotion/delete"](uuid);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Verkaufsaktion ${title} erfolgreich gelöscht.`
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Löschen der Verkaufsaktion: ${error}`
        );
        throw error;
    }
}
