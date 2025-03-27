/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, session, hook } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: updated_by } = session.getIssuer();
        const { uuid } = options;
        const globalData = {
            uuid,
            code: undefined,
            value: undefined,
            name: undefined,
            description: undefined,
            localize: undefined,
            description: undefined,
            updated_by
        };

        for (const item of target) {
            if (item.attributes.name in globalData === false) {
                continue;
            }
            globalData[item.attributes.name] = item.value;
        }
        await hook["global/update"](globalData);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Variable ${globalData.name} erfolgreich aktualisiert.`
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler bei der Aktualisierung der Variable: ${error}`
        );
        throw error;
    }
}
