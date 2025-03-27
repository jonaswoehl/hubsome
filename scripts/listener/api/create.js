/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, session, hook } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: created_by } = session.getIssuer();
        const apiData = {
            name: undefined,
            created_by
        };
        for (const item of target) {
            if (item.attributes.name in apiData === false) {
                continue;
            }
            apiData[item.attributes.name] = item.value;
        }
        await hook["api/create"](apiData);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `API ${apiData.name} erfolgreich erstellt.`
        );
        client.execute("toggleOverlay", "#overlay-api-create", false);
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
