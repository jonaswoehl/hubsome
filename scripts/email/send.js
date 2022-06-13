/*
require the needed custom scripts
*/
const database = require("../database");
const config = require("../../config.js");
const email = require("./connection.js");
const session = require("../session");
const engine = require("../engine");

module.exports = function(data) {
  return new Promise(async function(resolve, reject) {
    try {
      let emailData = await database.email.data.get(data.email_uuid);
      let mailboxData = await database.mailbox.data.get(emailData.mailbox_uuid);
      let template = engine.backend._compileTemplate(emailData.html);
      let templateOptions = {};
      let context = {
        recipient: data.recipient
      };
      let html = engine.backend._renderTemplate(template, context, templateOptions);
      await email.sendMail({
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
