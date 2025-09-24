/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, session, hook } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: created_by } = session.getIssuer();
        const roleData = {
            name: undefined,
            code: undefined,
            created_by
        };
        for (const item of target) {
            if (item.attributes.name in roleData === false) {
                continue;
            }
            roleData[item.attributes.name] = item.value;
        }
        await hook["role/create"](roleData);
        await client.refresh(".resource-list");
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Rolle ${roleData.name} erfolgreich erstellt.`
        );
        client.execute("toggleOverlay", "#overlay-post-create", false);
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Erstellen der Rolle: ${error}`
        );
        throw error;
    }
}
