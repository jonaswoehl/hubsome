import { fromMailbox } from "./connection.js";
import { get } from "../core/cache/core.js";
const core = {
    cache: {
        core: {
            get
        }
    }
}

/**
 * sends an email either with a given or the default mailbox
 * @param {object} emailData 
 * @param {string} emailData.subject
 * @param {string} emailData.html 
 * @param {string} [emailData.text]
 * @param {string} [emailData.replyTo]
 * @param {"high" | "normal" | "low"} [emailData.priority]
 * @param {{filename:string,content:Buffer}[]} [emailData.attachemnts]
 * @param {object} recipientData 
 * @param {string} recipientData.email
 * @param {import("@hubsome/types").Mailbox} [mailboxData] 
 * @returns {Promise<void>}
 */
export default async function (emailData, recipientData, mailboxData) {
    try {
        if (!mailboxData) {
            mailboxData = core.cache.core.get("mailbox").find(function(item) {
                return item.default == true
            })
        }
        await fromMailbox(mailboxData).sendMail({
            from: `${mailboxData.name} <${mailboxData.email}>`,
            to: recipientData.email,
            ...emailData
        });
    } catch (error) {
        throw error
    }
}
