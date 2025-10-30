import type { Context, ListenerTarget, ResourceUUID } from "@src/types/index.js";

type ListenerOptions = {
    uuid: ResourceUUID;
}

export default async function (target: ListenerTarget, options: ListenerOptions, utility: Context) {
    const { client, hook } = utility;
    try {
        const { uuid } = options;
        await hook["token/delete"](uuid);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Token erfolgreich gelöscht.`
        );
    } catch (error) {
        console.log(error);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Löschen des Tokens: ${error}`
        );
    }
}
