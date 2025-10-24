import type { Mailbox, MailboxRaw } from "@types";

import { decrypt } from "@src/scripts/shared/password.js";

export function extend(mailboxItem: MailboxRaw): Mailbox {
    if (mailboxItem.password) {
        mailboxItem.password = decrypt(mailboxItem.password);
    }
    mailboxItem._resource = "mailbox";
    return mailboxItem as Mailbox;
}
