/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, session, hook } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: created_by } = session.getIssuer();
        const scriptData = {
            name: undefined,
            code: undefined,
            created_by
        };
        for (const item of target) {
            if (item.attributes.name in scriptData === false) {
                continue;
            }
            scriptData[item.attributes.name] = item.value;
        }
        await hook["script/create"](scriptData);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Script ${scriptData.name} erfolgreich erstellt.`
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Erstellen des Scripts: ${error}.`
        );
    }
}
