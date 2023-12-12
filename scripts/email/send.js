import connection from "./connection.js";
import * as core from "../core/index.js";

export default async function (emailData, recipientData, mailboxData) {
    try {
        const context = {
            recipient: recipientData
        };
        await connection.sendMail({
            from: `${mailboxData.name}<${mailboxData.address}>`,
            to: recipientData.email,
            subject: emailData.subject,
            text: emailData.text,
            html: emailData.html
        });
    } catch (error) {
        throw error
    }
}
