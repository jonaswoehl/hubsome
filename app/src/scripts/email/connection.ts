import type { MailboxConnectionInformation } from "@types";

import nodemailer, { type Transporter, type TransportOptions } from "nodemailer";

export function fromMailbox(mailboxData: MailboxConnectionInformation): Transporter {
    return nodemailer.createTransport({
        host: mailboxData.server,
        secure: mailboxData.secure,
        tls: {
            rejectUnauthorized: false
        },
        port: mailboxData.port,
        auth: {
            user: mailboxData.user,
            pass: mailboxData.password
        }
    } as TransportOptions);
}

export function verify(mailboxData: MailboxConnectionInformation): Promise<void> {
    return new Promise(function (resolve, reject) {
        fromMailbox(mailboxData).verify(function (error, success) {
            if (error) {
                reject(error);
            } else {
                resolve();
            }
        });
    });
}
