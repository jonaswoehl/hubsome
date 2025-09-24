/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, session, hook } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: created_by } = session.getIssuer();
        const pageData = {
            created_by
        };
        for (const item of target) {
            pageData[item.attributes.name] = item.value;
        }
        await hook["page/create"](pageData);
        await client.refresh(".resource-list");
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Seite ${pageData.slug} erfolgreich erstellt.`
        );
        client.execute("toggleOverlay", "#overlay-page-create", false);
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Erstellen der Seite: ${error}`
        );
        throw error;
    }
}
