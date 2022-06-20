import * as config from "../../config.js";
import * as email from "./connection.js";
import * as session from "../session/index.js";
import * as engine from "../engine/index.js";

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

export {send};
