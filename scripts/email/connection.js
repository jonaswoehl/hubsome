import nodemailer from "nodemailer";
import * as config from "../../config.js";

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

export default nodemailer.createTransport(connectionOptions);