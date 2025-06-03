/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, session, hook } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const collectionData = {};
        for (const item of target) {
            collectionData[item.attributes.name] = item.value;
        }
        const { uuid: created_by } = session.getIssuer();
        collectionData.created_by = created_by;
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
