import type { Mailbox } from "@types";

import core from "@src/scripts/core/index.js";

/**
 * the mailbox an email is sent from: the one given, otherwise the default one - only an active mailbox sends, an
 * inactive one (also the default) is refused rather than replaced by another
 */
export function getMailboxForSending(mailboxData?: Mailbox | null): Mailbox {
    const mailbox = mailboxData ?? core.cache.core.get<Mailbox>("mailbox")?.find(function (item) {
        return item.default == true;
    }) ?? null;
    if (!mailbox) {
        throw "no default mailbox found";
    }
    if (!mailbox.active) {
        throw mailboxData
            ? `the mailbox ${mailbox.email} is inactive`
            : `the default mailbox ${mailbox.email} is inactive`;
    }
    return mailbox;
}
