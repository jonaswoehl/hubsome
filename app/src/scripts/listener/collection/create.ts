import type { CollectionInsert, Context, ListenerTarget } from "@src/types/index.js";

export default async function (target: ListenerTarget[], options: Record<string,any>, utility: Context) {
    const { client, session, hook, getValueFromTarget } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: created_by } = session.getIssuer();
        const collectionData: CollectionInsert = {
            slug: getValueFromTarget("slug", target, "string") ,
            type: getValueFromTarget("type", target, "string"),
            active: false,
            created_by
        };
        await hook["collection/create"](collectionData);
        await client.refresh(".resource-list");
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Collection ${collectionData.slug} erfolgreich erstellt.`
        );
        client.execute("toggleOverlay", "#overlay-collection-create", false);
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Erstellen der Collection: ${error}`
        );
        throw error;
    }
}
