import type { Context, ListenerTarget, MailboxInsert } from "@src/types/index.js";

import email from "@src/scripts/email/index.js";

export default async function (target: ListenerTarget[], options: Record<string,any>, utility: Context) {
    const { client, hook, getValueFromTarget } = utility;
    try {
        const mailboxData: MailboxInsert = {
            title: "Standard",
            name: getValueFromTarget("name", target, "string"),
            email: getValueFromTarget("email", target, "string"),
            server: getValueFromTarget("server", target, "string"),
            user: getValueFromTarget("user", target, "string"),
            password: getValueFromTarget("password", target, "string"),
            default: true,
            active: true,
            created_by: "setup"
        };
        console.log(mailboxData)
        const mailboxCreated = await hook["mailbox/create"](mailboxData);
        console.log(mailboxCreated)
        try {
            await email.connection.verify(mailboxCreated);
        } catch (error) {
            await hook["mailbox/delete"](mailboxCreated.uuid);
            throw "connection invalid";
        }
        try {
            await hook["setup/complete"]();
        } catch (error) {}
        await client.refresh();
    } catch (error) {}
}
