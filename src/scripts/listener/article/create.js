/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, session, hook } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const articleData = {};
        for (const item of target) {
            articleData[item.attributes.name] = item.value;
        }
        const { uuid: created_by } = session.getIssuer();
        articleData.created_by = created_by;
        await hook["article/create"](articleData);
        await client.refresh(".resource-list");
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Artikel ${articleData.name} erfolgreich erstellt.`
        );
        client.execute("toggleOverlay", "#overlay-article-create", false);
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Erstellen des Artikels: ${error}`
        );
        throw error;
    }
}
