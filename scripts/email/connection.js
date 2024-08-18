import nodemailer from "nodemailer";
import * as config from "../../config.js";

function fromMailbox(mailboxData) {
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
    })
}

function verify(mailboxData) {
    return new Promise(function(resolve, reject) {
        fromMailbox(mailboxData).verify(function(error, success) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

export {
    fromMailbox,
    verify
}