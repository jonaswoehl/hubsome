import type { Context, ListenerTarget, ResourceIdentifier, ResourceUUID, Token } from "@src/types/index.js";

type ListenerOptions = {
    resource: ResourceIdentifier;
    resource_uuid: ResourceUUID;
    type: Token["type"]
}

export default async function (target: ListenerTarget, options: ListenerOptions, utility: Context) {
    const { client, hook } = utility;
    try {
        const { resource, resource_uuid, type } = options;
        const tokenCreated = await hook["token/create"]({
            resource,
            resource_uuid,
            type
        });
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Token ${tokenCreated.token} erfolgreich erstellt.`
        );
    } catch (error) {
        console.log(error);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Erstellen des Tokens: ${error}`
        );
    }
}
