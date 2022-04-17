const nodemailer = require("nodemailer");
const config = require("../../config.js");
const path = require("path");

// configure the connection details
// credentials are in config.js
var transporter = nodemailer.createTransport({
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

module.exports = transporter;
