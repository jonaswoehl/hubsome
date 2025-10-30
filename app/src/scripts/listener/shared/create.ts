import type { Context, ListenerTarget, ResourceIdentifier } from "@src/types/index.js";

type ListenerOptions = {
    resource_alias: ResourceIdentifier;
}

export default async function (target: ListenerTarget, options: ListenerOptions, utility: Context) {
    const { client, session, hook } = utility;
    const { resource_alias } = options;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: created_by } = session.getIssuer();
        const sharedData = {
            created_by
        };
        await hook["shared/create"](sharedData, resource_alias);
        await client.refresh(".resource-list");
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Element erfolgreich erstellt.`
        );
        client.execute("toggleOverlay", "#overlay-member-create", false);
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Erstellen des Elements: ${error}`
        );
        throw error;
    }
}
