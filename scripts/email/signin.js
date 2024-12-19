import * as config from "../../config.js";
import { fromMailbox } from "./connection.js";
import * as session from "../session/index.js";
import * as core from "../core/index.js";
import inlineCss from "inline-css";
import path from "path";

/**
 * 
 * @param {import("@hubsome/types").User | import("@hubsome/types").MemberTemplate} recipientData 
 * @param {import("@hubsome/types").Token} tokenData 
 * @param {import("@hubsome/types").ResourceIdentifier} resource 
 * @param {import("@hubsome/types").SessionId} sessionId 
 * @returns 
 */
async function send(recipientData, tokenData, resource, sessionId) {
    try {
        const cacheThemeView = core.cache.theme.get("view");
        const cacheThemeLayout = core.cache.theme.get("layout");
        const target = resource === "user" ? "backend" : "frontend";
        const mailboxDefault = core.cache.core.get("mailbox").find(function(item) {
            return item.default == true
        })
        
        // default behaviour
        // default view path from core
        let viewPath = "views/email/signin.hbs";
        let renderEngine = core.engine.backend;
        /** @type {string | boolean} */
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
        if (!cacheThemeLayout.includes("email")) {
            layout = false
        }
        // ----------
        // final rendering
        // ----------
        const context = {
            ...core.cache.session.get(sessionId, target), ...{
                layout,
                prevent_callback: true,
                signin: {
                    url: session.signinUrl.create(tokenData.token),
                    token: tokenData,
                    issuer: {
                        resource,
                        ...recipientData
                    }
                }
            }
        };
        const html = await renderEngine.renderViewFromFile(path.join(config.app.root, viewPath), context);
        const inlined = await inlineCss(html, {
            url: "filePath"
        });
        await fromMailbox(mailboxDefault).sendMail({
            from: `${mailboxDefault.name} <${mailboxDefault.email}>`,
            to: recipientData.email,
            subject: "Ihr Login-Link",
            text: "Textversion",
            html: inlined
        })
        return true
    } catch (error) {
        throw error
    }
}

export { 
    send 
}