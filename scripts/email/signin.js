import * as config from "../../config.js";
import send from "./send.js";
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
 * @returns {Promise<void>}
 */
export default async function (recipientData, tokenData, resource, sessionId) {
    try {
        const cacheThemeLayout = core.cache.theme.get("layout");
        const target = resource === "user" ? "backend" : "frontend";
        const mailboxDefault = core.cache.core
            .get("mailbox")
            .find(function (item) {
                return item.default == true;
            });

        /** @type {string | boolean} */
        const layout = cacheThemeLayout.includes("email") ? "email" : false;
        let html = "";
        let text = "";

        const context = {
            ...core.cache.session.get(sessionId, target),
            ...{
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

        switch (target) {
            case "backend":
                const viewPath = "views/email/signin.hbs";
                html = await core.engine.backend.renderViewFromFile(
                    path.join(config.app.root, viewPath),
                    context
                );
                text = "Textversion";
                break;
            case "frontend":
                /** @type {import("@hubsome/types").Template} */
                const frontendTemplate = core.cache.core
                    .get("template")
                    ?.find(
                        function (
                            /** @type {import("@hubsome/types").Template} */ item
                        ) {
                            return (
                                item.type === "view" &&
                                item.kind === "email" &&
                                item.code === "signin"
                            );
                        }
                    );
                html = await core.engine.frontend.renderString(
                    frontendTemplate.html,
                    context
                );
                break;
        }

        // const inlined = await inlineCss(html, {
        //     url: "filePath",
        // });
        await send(
            {
                subject: "Ihr Login-Link",
                text: text ?? null,
                html
            },
            recipientData,
            mailboxDefault
        );
    } catch (error) {
        throw error;
    }
}
