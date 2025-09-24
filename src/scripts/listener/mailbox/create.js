/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, session, hook } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: created_by } = session.getIssuer();
        const mailboxData = {
            title: undefined,
            created_by
        };
        for (const item of target) {
            if (item.attributes.name in mailboxData === false) {
                continue;
            }
            mailboxData[item.attributes.name] = item.value;
        }
        await hook["mailbox/create"](mailboxData);
        await client.refresh(".resource-list");
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Postfach ${mailboxData.title} erfolgreich erstellt.`
        );
        client.execute("toggleOverlay", "#overlay-mailbox-create", false);
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Erstellen des Postfachs: ${error}`
        );
        throw error;
    }
}
