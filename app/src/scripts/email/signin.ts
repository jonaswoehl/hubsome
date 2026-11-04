import type {
    Mailbox,
    MemberTemplate,
    RecipientData,
    ResourceIdentifier,
    SessionId,
    Template,
    Token,
    User
} from "@types";

import path from "path";

import * as config from "@src/config.js";
import send from "@src/scripts/email/send.js";
import { applyTemplateCss } from "@src/scripts/email/shared.js";
import session from "@src/scripts/session/index.js";
import core from "@src/scripts/core/index.js";

export default async function (
    recipientData: User | MemberTemplate,
    tokenData: Token,
    resource: ResourceIdentifier,
    sessionId: SessionId,
    code?: string | null
): Promise<void> {
    try {
        const cacheThemeLayout = core.cache.theme.get("layout");
        if (!cacheThemeLayout) {
            throw "error getting theme layouts from cache";
        }
        const target = resource === "user" ? "backend" : "frontend";
        const mailboxDefault =
            core.cache.core.get<Mailbox>("mailbox")?.find(function (item) {
                return item.default == true;
            }) ?? null;
        if (!mailboxDefault) {
            throw "no default mailbox found";
        }

        const layout: string | boolean = cacheThemeLayout.includes("email")
            ? "email"
            : false;
        let html = "";
        let text = "";

        const context = {
            ...core.cache.session.get(sessionId, target),
            ...{
                layout,
                prevent_callback: true,
                signin: {
                    url: session.signin.createUrl(tokenData.token),
                    code: code ?? null,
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
                const frontendTemplate = core.cache.core
                    .get<Template>("template")
                    ?.find(function (item) {
                        return (
                            item.type === "view" &&
                            item.kind === "email" &&
                            item.code === "signin"
                        );
                    });
                if (!frontendTemplate) {
                    throw "can not find view template for email signin";
                }
                if (!frontendTemplate.html) {
                    throw "no content found in signin email template";
                }
                html = await core.engine.frontend.renderString(
                    frontendTemplate.html,
                    context
                );
                if (frontendTemplate.css) {
                    html = await applyTemplateCss(
                        html,
                        frontendTemplate.css,
                        frontendTemplate.inline_css
                    );
                }
                break;
        }

        await send(
            {
                subject: "Ihr Login-Link",
                text: text ?? null,
                html
            },
            recipientData as RecipientData,
            mailboxDefault
        );

    } catch(error) {
        console.log(error)
    }
}
