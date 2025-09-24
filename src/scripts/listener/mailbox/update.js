/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, session, hook } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: updated_by } = session.getIssuer();
        const { uuid } = options;
        if (!uuid) {
            throw "missing mailbox uuid";
        }
        const mailboxData = {
            uuid,
            title: undefined,
            description: undefined,
            name: undefined,
            email: undefined,
            server: undefined,
            user: undefined,
            password: undefined,
            secure: undefined,
            port: undefined,
            default: undefined,
            active: undefined,
            field: [],
            updated_by
        };
        for (const item of target) {
            if (item.attributes.name in mailboxData) {
                mailboxData[item.attributes.name] = item.value;
                continue;
            }
            mailboxData.field.push({
                code: item.attributes.name,
                value: item.value
            });
        }
        await hook["mailbox/update"](mailboxData);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Postfach ${mailboxData.title} erfolgreich aktualisiert.`
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Aktualisieren des Postfachs: ${error}`
        );
        throw error;
    }
}
