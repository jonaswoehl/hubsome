import type { EmailData, EmailSend, Mailbox, RecipientData } from "@types";

import { fromMailbox } from "./connection.js";
import core from "@src/scripts/core/index.js";

export default async function (
    emailData: EmailData,
    recipientData: RecipientData,
    mailboxData?: Mailbox
): Promise<void> {
    let mailboxToUse: Mailbox | undefined | null = mailboxData;
    if (!mailboxToUse) {
        mailboxToUse =
            core.cache.core.get<Mailbox>("mailbox")?.find(function (item) {
                return item.default == true;
            }) ?? null;
        if (!mailboxToUse) {
            throw "no default mailbox found";
        }
    }
    if (!recipientData.email) {
        throw "missing recipient email";
    }
    await fromMailbox(mailboxToUse).sendMail({
        from: `${mailboxToUse.name} <${mailboxToUse.email}>`,
        to: recipientData.email,
        ...emailData
    });
}
