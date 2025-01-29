import { decrypt } from "../../shared/password.js";

/**
 * 
 * @param {import("@hubsome/types").Mailbox} mailboxItem 
 * @returns {import("@hubsome/types").Mailbox}
 */
function extend(mailboxItem) {
    if (mailboxItem.password) {
        mailboxItem.password = decrypt(mailboxItem.password);
    }
    mailboxItem._resource = "mailbox";
    return mailboxItem
}

export {
    extend
}