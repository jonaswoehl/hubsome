import type { Mailbox, MailboxRaw } from "@types";

import { decryptOrNull } from "@src/scripts/shared/password.js";

export function extend(mailboxItem: MailboxRaw): Mailbox {
    if (mailboxItem.password) {
        mailboxItem.password = decryptOrNull(mailboxItem.password, `the password of the mailbox ${mailboxItem.uuid}`) ?? "";
    }
    mailboxItem._resource = "mailbox";
    return mailboxItem as Mailbox;
}
