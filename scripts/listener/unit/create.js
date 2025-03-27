/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, session, hook } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: created_by } = session.getIssuer();
        const unitData = {
            name: undefined,
            type: undefined,
            symbol: undefined,
            created_by
        };
        for (const item of target) {
            if (item.attributes.name in unitData === false) {
                continue;
            }
            unitData[item.attributes.name] = item.value;
        }
        await hook["unit/create"](unitData);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Einheit ${unitData.name} erfolgreich erstellt.`
        );
        client.execute("toggleOverlay", "#overlay-post-create", false);
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Erstellen der Einheit: ${error}`
        );
        throw error;
    }
}
