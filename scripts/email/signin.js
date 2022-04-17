/*
require the needed custom scripts
*/
const config = require("../../config.js");
const email = require("./connection.js");
const session = require("../session");

let send = function(target, recipient, token, context) {
  appInstance.render("mail_signin", {
    layout: "mail",
    message: "now from app.render",
    signin_url: session.signinUrl.create(target, token)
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
