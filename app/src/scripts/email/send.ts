import type { EmailData, Mailbox, RecipientData } from "@types";

import { fromMailbox } from "./connection.js";
import { getMailboxForSending } from "./mailbox.js";

export default async function (
    emailData: EmailData,
    recipientData: RecipientData,
    mailboxData?: Mailbox
): Promise<void> {
    const mailboxToUse = getMailboxForSending(mailboxData);
    if (!recipientData.email) {
        throw "missing recipient email";
    }
    await fromMailbox(mailboxToUse).sendMail({
        from: `${mailboxToUse.name} <${mailboxToUse.email}>`,
        to: recipientData.email,
        ...emailData
    });
}
