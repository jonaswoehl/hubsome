import type { Mailbox } from "@types";

import nodemailer, { type Transporter } from "nodemailer";

export function fromMailbox(mailboxData: Mailbox): Transporter {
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
    });
}

export function verify(mailboxData: Mailbox): Promise<void> {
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
