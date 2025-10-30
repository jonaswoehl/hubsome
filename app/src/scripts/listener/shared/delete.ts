import type { Context, ListenerTarget, ResourceIdentifier, ResourceUUID } from "@src/types/index.js";

type ListenerOptions = {
    uuid: ResourceUUID;
    resource_alias: ResourceIdentifier;
}

export default async function (target: ListenerTarget, options: ListenerOptions, utility: Context) {
    const { client, hook } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid, resource_alias } = options;
        await hook["shared/delete"](uuid, resource_alias);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Element erfolgreich gelöscht.`
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Löschen des Elements: ${error}`
        );
        throw error;
    }
}
