/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, session, hook } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: created_by } = session.getIssuer();
        const globalData = {
            code: undefined,
            name: undefined,
            value: undefined,
            created_by
        };
        for (const item of target) {
            if (item.attributes.name in globalData === false) {
                continue;
            }
            globalData[item.attributes.name] = item.value;
        }
        await hook["global/create"](globalData);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Variable ${globalData.name} erfolgreich erstellt.`
        );
        client.execute("toggleOverlay", "#overlay-global-create", false);
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Erstellen der Variable: ${error}`
        );
        throw error;
    }
}
