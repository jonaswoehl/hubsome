/*
require the needed custom scripts
*/
import * as database from "../database/index.js";
import * as config from "../../config.js";
import connection from "./connection.js";
import * as session from "../session/index.js";
import * as core from "../core/index.js";

export default function(data) {
  return new Promise(async function(resolve, reject) {
    try {
      let emailData = await database.email.data.get(data.email_uuid);
      let mailboxData = await database.mailbox.data.get(emailData.mailbox_uuid);
      let template = core.engine.backend._compileTemplate(emailData.html);
      let templateOptions = {};
      let context = {
        recipient: data.recipient
      };
      let html = core.engine.backend._renderTemplate(template, context, templateOptions);
      await connection.sendMail({
        from: mailboxData.name + " <" + mailboxData.address + ">",
        to: data.recipient.email,
        subject: emailData.subject,
        text: emailData.text,
        html: html
      });
      resolve()
    } catch(error) {
      reject(error)
    }
  })
}
