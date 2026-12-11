import type { Context, ListenerTarget, MailboxInsert } from "@src/types/index.js";

import { completeCreate } from "@src/scripts/listener/shared.js";

export default async function (target: ListenerTarget[], options: Record<string,any>, utility: Context) {
    const { client, session, hook, getValueFromTarget, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { uuid: created_by } = session.getIssuer();
        const port = getValueFromTarget<number>("port", target, "number");
        const mailboxData: MailboxInsert = {
            title: getValueFromTarget("title", target, "string"),
            name: getValueFromTarget("name", target, "string"),
            email: getValueFromTarget("email", target, "string"),
            server: getValueFromTarget("server", target, "string"),
            user: getValueFromTarget("user", target, "string"),
            password: getValueFromTarget("password", target, "string"),
            port: Number.isInteger(port) && port > 0 ? port : 465,
            secure: getValueFromTarget("secure", target, "boolean"),
            created_by
        };
        // the columns of the connection and the sender are required by the table - asked for in the overlay
        const missing = (["title", "name", "email", "server", "user", "password"] as const).filter(key => !mailboxData[key]?.trim());
        if (missing.length) {
            throw locale.translate("Please fill in: {field}", { field: missing.join(", ") });
        }
        await hook["mailbox/create"](mailboxData);
        await completeCreate(client, "mailbox");
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Mailbox {title} created successfully.", { title: mailboxData.title })
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while creating the mailbox: {error}", { error })
        );
        throw error;
    }
}
