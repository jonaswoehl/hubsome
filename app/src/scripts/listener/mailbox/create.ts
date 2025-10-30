import type { Context, ListenerTarget, MailboxInsert } from "@src/types/index.js";

export default async function (target: ListenerTarget[], options: Record<string,any>, utility: Context) {
    const { client, session, hook, getValueFromTarget } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: created_by } = session.getIssuer();
        const mailboxData: MailboxInsert = {
            title: getValueFromTarget("title", target, "string"),
            created_by
        };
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
