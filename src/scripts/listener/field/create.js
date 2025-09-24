/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, session, hook } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: created_by } = session.getIssuer();
        const fieldData = {
            resource: undefined,
            type: undefined,
            code: undefined,
            name: undefined,
            created_by
        };
        for (const item of target) {
            if (item.attributes.name in fieldData === false) {
                continue;
            }
            fieldData[item.attributes.name] = item.value;
        }
        await hook["field/create"](fieldData);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Feld ${fieldData.name} erfolgreich erstellt.`
        );
        client.execute("toggleOverlay", "#overlay-field-create", false);
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler bei der Erstellung des Felds: ${error}`
        );
        client.execute("toggleOverlay", "#overlay-field-create", false);
        throw error;
    }
}
