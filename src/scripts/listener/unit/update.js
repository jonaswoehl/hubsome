/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, session, hook } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: updated_by } = session.getIssuer();
        const { uuid } = options;
        if (!uuid) {
            throw "missing unit uuid";
        }
        const unitData = {
            uuid,
            name: undefined,
            type: undefined,
            symbol: undefined,
            updated_by
        };
        for (const item of target) {
            switch (item.attributes.name) {
                default:
                    if (item.attributes.name in unitData) {
                        unitData[item.attributes.name] = item.value;
                    }
                    break;
            }
        }
        await hook["unit/update"](unitData);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Einheit ${unitData.name} erfolgreich aktualisiert.`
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
