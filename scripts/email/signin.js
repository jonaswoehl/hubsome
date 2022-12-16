import * as config from "../../config.js";
import connection from "./connection.js";
import * as session from "../session/index.js";
import * as core from "../core/index.js";
import * as database from "../database/index.js";
import * as file from "../file/index.js";
import { promises as fs } from "fs";
import path from "path";

function send(recipientData, tokenData, resource, sessionId) {
  return new Promise(async function(resolve, reject) {
    try {
      const cacheThemeView = core.cache.theme.get("view");
      const cacheThemeLayout = core.cache.theme.get("layout");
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
      const themeActive = core.cache.theme.get("data");
      // check if the theme comes with a custom template
      // if yes, use it
      if (cacheThemeView.includes("email_signin")) {
        renderEngine = core.engine.frontend;
        viewPath = `content/themes/${themeActive.file.name}/views/email_signin.hbs`
      }
      if (cacheThemeLayout.includes("email") === false) {
        layout = false
      }
      // ----------
      // final rendering
      // ----------
      const coreBusinessUuid = await database.setting.core.brand.getBusiness();
      const settingCoreLink = await database.setting.core.link.get();
      recipientData.resource = resource;
      const context = {...core.cache.session.get(sessionId), ...{
        layout: layout,
        signin: {
          url: session.signinUrl.create(tokenData.token),
          token: tokenData,
          recipient: recipientData
        }
      }};
      renderEngine.renderView(viewPath, context, async function(error, html) {
        if (error) {
          throw error
        } else {
          await connection.sendMail({
            from: config.email.sender.signin,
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
