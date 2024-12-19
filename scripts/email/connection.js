import nodemailer from "nodemailer";

/**
 * 
 * @param {import("@hubsome/types").Mailbox} mailboxData 
 * @returns {object}
 */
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

/**
 * 
 * @param {import("@hubsome/types").Mailbox} mailboxData 
 * @returns {Promise<void>}
 */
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