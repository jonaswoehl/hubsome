import type { Context, ListenerTarget, Post, ResourceUUID } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";

type ListenerOptions = {
    uuid: ResourceUUID;
}

export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, hook, getValueFromTarget } = utility;
    client.execute("toggleLoadingOverlay", true);
    try {
        const slugValidation = getValueFromTarget<string>("slug", target, "string");
        const { uuid } = options;
        const { slug } = core.cache.core.getResourceByKey<Post>("post", "uuid", uuid);
        if (slugValidation !== slug) {
            throw `slug validation input ${slugValidation} not matching slug ${slug}`;
        }
        await hook["post/delete"](uuid);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Beitrag ${slug} erfolgreich gelöscht.`
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Löschen des Beitrags: ${error}.`
        );
        throw error;
    }
}
