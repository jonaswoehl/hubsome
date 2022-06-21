import * as config from "../../config.js";
import connection from "./connection.js";
import * as session from "../session/index.js";
import * as engine from "../engine/index.js";
import * as shared from "../shared/index.js";

function send(recipient, token, context) {
  return new Promise(function(resolve, reject) {
    try {
      engine.backend().renderView("views/mail_signin.hbs", {
        layout: false,
        message: "now via express handlebars",
        signin_url: session.signinUrl.create(token)
      }, async function(error, html) {
        if (error) {
          throw error
        } else {
          await connection.sendMail({
            from: config.mail.sender.signin,
            to: recipient,
            subject: "Ihr Login-Link",
            text: "Textversion",
            html: html
          });
          resolve();
        }
      })
    } catch(error) {
      reject(error)
    }
  })
}

export {send};
