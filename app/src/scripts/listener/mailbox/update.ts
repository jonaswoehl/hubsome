import type { Context, ListenerTarget, MailboxUpdate, ResourceUUID } from "@src/types/index.js";

type ListenerOptions = {
    uuid: ResourceUUID;
}

export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, session, hook, getValueFromTarget } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: updated_by } = session.getIssuer();
        const { uuid } = options;
        if (!uuid) {
            throw "missing mailbox uuid";
        }
        const mailboxData: MailboxUpdate = {
            uuid,
            title: getValueFromTarget("title", target, "string"),
            description: getValueFromTarget("description", target, "string"),
            name: getValueFromTarget("name", target, "string"),
            email: getValueFromTarget("email", target, "string"),
            server: getValueFromTarget("server", target, "string"),
            user: getValueFromTarget("user", target, "string"),
            password: getValueFromTarget("password", target, "string"),
            secure: getValueFromTarget("secure", target, "boolean"),
            port: getValueFromTarget("port", target, "number"),
            default: getValueFromTarget("default", target, "boolean"),
            active: getValueFromTarget("active", target, "boolean"),
            updated_by
        };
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
