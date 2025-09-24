/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, session, hook } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: created_by } = session.getIssuer();
        const cookieData = {
            code: undefined,
            name: undefined,
            type: undefined,
            created_by
        };
        for (const item of target) {
            if (item.attributes.name in cookieData === false) {
                continue;
            }
            cookieData[item.attributes.name] = item.value;
        }
        await hook["cookie/create"](cookieData);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Cookie ${cookieData.name} erfolgreich erstellt.`
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Erstellen des Cookies: ${error}.`
        );
    }
}
