/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, session, hook } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid } = options;
        const { uuid: updated_by } = session.getIssuer();
        const apiData = {
            uuid,
            updated_by
        };
        await hook["api/refresh-token"](apiData);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `API Token erfolgreich aktualisiert.`
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Aktualiseren des API Tokens: ${error}.`
        );
        throw error;
    }
}
