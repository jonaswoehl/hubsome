import * as database from "../database/index.js";
import connection from "./connection.js";
import * as core from "../core/index.js";

export default async function (data) {
    try {
        const emailData = await database.email.data.get(data.email_uuid);
        const mailboxData = await database.mailbox.data.get(emailData.mailbox_uuid);
        const context = {
            recipient: data.recipient
        };
        const html = core.engine.backend.renderString(emailData.html, context, {});
        await connection.sendMail({
            from: `${mailboxData.name}<${mailboxData.address}>`,
            to: data.recipient.email,
            subject: emailData.subject,
            text: emailData.text,
            html: html
        });
    } catch (error) {
        throw error
    }
}
