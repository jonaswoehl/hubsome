import type { Collection, Context, ListenerTarget, ResourceUUID } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";

type ListenerOptions = {
    uuid: ResourceUUID;
}

export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, hook, getValueFromTarget } = utility;
    client.execute("toggleLoadingOverlay", true);
    try {
        const { uuid } = options;
        const { slug } = core.cache.core.getResourceByKey<Collection>("collection", "uuid", uuid);
        const slugValidation = getValueFromTarget("slug", target, "string");
        if (slugValidation !== slug) {
            throw `slug validation input ${slugValidation} not matching name ${slug}`;
        }
        await hook["collection/delete"](uuid);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Collection ${slug} erfolgreich gelöscht.`
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Löschen der Collection: ${error}.`
        );
    }
}
