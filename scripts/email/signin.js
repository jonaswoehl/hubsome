import * as config from "../../config.js";
import connection from "./connection.js";
import * as session from "../session/index.js";
import * as core from "../core/index.js";
import * as shared from "../shared/index.js";
import * as database from "../database/index.js";
import * as file from "../file/index.js";
import fs from "fs";
import path from "path";

function send(recipientData, tokenData, resource) {
  return new Promise(async function(resolve, reject) {
    try {
      // ----------
      // default behaviour
      // ----------
      // default view path from core
      let viewPath = "views/email/signin.hbs";
      // default rendering engine
      let renderEngine = core.engine.backend;
      let layout = "email";
      // ----------
      // custom template
      // ----------
      const activeThemeData = await database.theme.data.getActive();
      const themeFile = await database.file.data.get(activeThemeData.file_uuid);
      const themeRootDirectory = file.utility.makePathAbsolute("partner.elaskon.de-theme", "theme");
      // check if the theme comes with a custom template
      // if yes, use it
      if (fs.existsSync(path.join(themeRootDirectory, "views/email_signin.hbs")) == true) {
        renderEngine = core.engine.frontend;
        viewPath = "content/themes/partner.elaskon.de-theme/views/email_signin.hbs"
      }
      if (fs.existsSync(path.join(themeRootDirectory, "views/layouts/email.hbs")) == false) {
        layout = false
      }
      // ----------
      // final rendering
      // ----------
      const coreBusinessUuid = await database.setting.core.brand.getBusiness();
      const themeActive = await database.theme.data.getActive();
      const settingCoreLink = await database.setting.core.link.get();
      recipientData.resource = resource
      renderEngine.renderView(viewPath, {
        layout: layout,
        signin: {
          url: session.signinUrl.create(tokenData.token)
        },
        brand: {
          business: await database.business.data.get(coreBusinessUuid),
          social: await database.setting.core.social.get()
        },
        theme: {
          setting: {
            custom: await database.theme.data.getConfigCustom({
              theme_uuid: themeActive.uuid
            })
          }
        },
        site: {
          name: settingCoreLink.root.name,
          url: {
            root: settingCoreLink.root
          }
        },
        token: tokenData,
        recipient: recipientData
      }, async function(error, html) {
        if (error) {
          throw error
        } else {
          await connection.sendMail({
            from: config.mail.sender.signin,
            to: recipientData.email,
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
