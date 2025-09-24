/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, session, hook } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: created_by } = session.getIssuer();
        const templateData = {
            code: undefined,
            name: undefined,
            type: undefined,
            kind: undefined,
            created_by
        };
        for (const item of target) {
            if (item.attributes.name in templateData === false) {
                continue;
            }
            templateData[item.attributes.name] = item.value;
        }
        await hook["template/create"](templateData);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Vorlage ${templateData.name} erfolgreich erstellt.`
        );
        client.execute("toggleOverlay", "#overlay-template-create", false);
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Erstellen der Vorlage: ${error}`
        );
        throw error;
    }
}
