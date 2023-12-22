import connection from "./connection.js";
import { get } from "../database/mailbox/all.js";
const database = {
    mailbox: {
        all: {
            get
        }
    }
}

export default async function (emailData, recipientData, mailboxData) {
    try {
        if (!mailboxData) {
            const mailboxes = await database.mailbox.all.get();
            if (!mailboxes) {
                throw `no mailboxes defined and no custom mailbox data provided`
            }
            mailboxData = mailboxes.at(0)
        }
        await connection.sendMail({
            from: `${mailboxData.name}<${mailboxData.email}>`,
            to: recipientData.email,
            ...emailData
        });
    } catch (error) {
        throw error
    }
}
