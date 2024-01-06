import { decrypt } from "../../shared/password.js";

function extend(mailboxItem) {
    mailboxItem.password = decrypt(mailboxItem.password);
    mailboxItem._resource = "mailbox";
    return mailboxItem
}

export {
    extend
}