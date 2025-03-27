import { fromMailbox } from "./connection.js";
import { get } from "../core/cache/core.js";
const core = {
    cache: {
        core: {
            get
        }
    }
};

/**
 * @type {import("@hubsome/types").EmailSend}
 */
export default async function (emailData, recipientData, mailboxData) {
    try {
        if (!mailboxData) {
            mailboxData = core.cache.core.get("mailbox").find(function (item) {
                return item.default == true;
            });
        }
        await fromMailbox(mailboxData).sendMail({
            from: `${mailboxData.name} <${mailboxData.email}>`,
            to: recipientData.email,
            ...emailData
        });
    } catch (error) {
        throw error;
    }
}
