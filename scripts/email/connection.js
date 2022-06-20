import nodemailer from "nodemailer";
import path from "path";
import * as config from "../../config.js";

// configure the connection details
// credentials are in config.js
export default nodemailer.createTransport({
  host: config.mail.connection.server,
  port: 25,
  secure: false,
  auth: {
    user: config.mail.connection.user,
    pass: config.mail.connection.password
  },
  tls: {
    rejectUnauthorized: false
  }
});
