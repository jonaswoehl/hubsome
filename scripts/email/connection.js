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

function fromEnvironment() {
    const connectionOptions = {
        host: config.email.connection.server,
        secure: !config.email.connection.port ?? false,
        tls: {
            rejectUnauthorized: false
        }
    };
    
    connectionOptions.port = config.email.connection.port ?? (connectionOptions.secure ? 465 : 587)
    
    if (config.email.connection.user && config.email.connection.password) {
        connectionOptions.auth = {
            user: config.email.connection.user,
            pass: config.email.connection.password
        }
    }

    return nodemailer.createTransport(connectionOptions)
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
    fromEnvironment,
    verify
}