import nodemailer from "nodemailer";
import * as config from "../../config.js";

// configure the connection details
// credentials are in config.js
export default nodemailer.createTransport({
  host: config.email.connection.server,
  secure: true,
  auth: {
    user: config.email.connection.user,
    pass: config.email.connection.password
  },
  tls: {
    rejectUnauthorized: false
  }
});
