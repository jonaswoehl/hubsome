import type { Context, ListenerTarget, MailboxInsert } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import email from "@src/scripts/email/index.js";

import { readText, runSetupStep } from "./shared.js";

/** thrown when the mail server can not be reached with the details - see below */
const CONNECTION_INVALID = "connection invalid";

/**
 * the default mailbox - it sends the login links, so it is only kept when the mail server accepts the details.
 * created once: the view shows the step as done afterwards, without the form
 */
export default async function (target: ListenerTarget[], options: Record<string, any>, utility: Context) {
    const { hook, getValueFromTarget, locale } = utility;
    await runSetupStep("mailbox", utility, async () => {
        if (await database.mailbox.data.getDefault()) {
            throw locale.translate("The mailbox has already been set up.");
        }
        const name = readText(getValueFromTarget("name", target, "string"));
        const address = readText(getValueFromTarget("email", target, "string"));
        const server = readText(getValueFromTarget("server", target, "string"));
        const user = readText(getValueFromTarget("user", target, "string"));
        const password = getValueFromTarget<string | null>("password", target, "string");
        if (!name || !address || !server || !user || !password) {
            throw locale.translate("Fill in every field.");
        }
        const port = Number(getValueFromTarget("port", target)) || 465;
        const mailboxData: MailboxInsert = {
            title: "Standard",
            name,
            email: address,
            server,
            user,
            password,
            port,
            secure: getValueFromTarget("secure", target, "boolean") === true,
            default: true,
            active: true,
            created_by: "setup"
        };
        const mailboxCreated = await hook["mailbox/create"](mailboxData);
        try {
            await email.connection.verify(mailboxCreated);
        } catch (error) {
            console.log("[scripts/listener/setup/create-mailbox] connection failed", error);
            await hook["mailbox/delete"](mailboxCreated.uuid);
            throw CONNECTION_INVALID;
        }
    }, (error) => {
        if (error === CONNECTION_INVALID) {
            return locale.translate("The mail server could not be reached with these details. Check the server, the port, the TLS setting and the credentials.");
        }
        return typeof error === "string" ? error : null;
    });
}
