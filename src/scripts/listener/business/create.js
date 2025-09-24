/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, session, hook } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: created_by } = session.getIssuer();
        const businessData = {
            created_by
        };
        for (const item of target) {
            businessData[item.attributes.name] = item.value;
        }
        await hook["business/create"](businessData);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Unternehmen ${businessData.name} erfolgreich erstellt.`
        );
        client.execute("toggleOverlay", "#overlay-business-create", false);
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Erstellen des Unternehmens: ${error}`
        );
        throw error;
    }
}
