import type { Context, ListenerTarget, MailboxInsert } from "@src/types/index.js";

export default async function (target: ListenerTarget[], options: Record<string,any>, utility: Context) {
    const { client, session, hook, getValueFromTarget, locale } = utility;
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
            locale.translate("Mailbox {title} created successfully.", { title: mailboxData.title })
        );
        client.execute("toggleOverlay", "#overlay-mailbox-create", false);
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
