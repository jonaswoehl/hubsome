/*
require the needed custom scripts
*/
const config = require("../../config.js");
const email = require("./connection.js");
const session = require("../session");
const engine = require("../engine");

let send = function(recipient, token, context, res) {
  res.render("mail_signin", {
    layout: "email",
    message: "now from app.render",
    signin_url: session.signinUrl.create(token)
  }, async function(error, html) {
    await email.sendMail({
      from: config.mail.sender.signin,
      to: recipient,
      subject: "Ihr Login-Link",
      text: "Textversion",
      html: html
    });
  })
}

module.exports = {
  send: send
}
