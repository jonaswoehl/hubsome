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

/**
 * sends the link that lets a member or user set a new password
 */
export default async function (
    recipientData: User | MemberTemplate,
    tokenData: Token,
    resource: ResourceIdentifier,
    sessionId: SessionId,
    resetPath?: string | null
): Promise<void> {
    const target = resource === "user" ? "backend" : "frontend";
    const mailboxDefault =
        core.cache.core.get<Mailbox>("mailbox")?.find(function (item) {
            return item.default == true;
        }) ?? null;
    if (!mailboxDefault) {
        throw "no default mailbox found";
    }

    const url = session.signin.createResetUrl(tokenData.token, resetPath);
    const cacheThemeLayout = core.cache.theme.get("layout");
    const layout: string | boolean =
        cacheThemeLayout?.includes("email") ? "email" : false;

    const context = {
        ...core.cache.session.get(sessionId, target),
        ...{
            layout,
            prevent_callback: true,
            password_reset: {
                url,
                token: tokenData,
                issuer: {
                    resource,
                    ...recipientData
                }
            }
        }
    };

    const html = await (async function () {
        switch (target) {
            case "backend":
                return await core.engine.backend.renderViewFromFile(
                    path.join(config.app.root, "views/email/password-reset.hbs"),
                    context
                );
            default:
                const template = core.cache.core
                    .get<Template>("template")
                    ?.find(function (item) {
                        return (
                            item.type === "view" &&
                            item.kind === "email" &&
                            item.code === "password_reset"
                        );
                    });
                if (!template?.html) {
                    return getFallbackHtml(url);
                }
                const rendered = await core.engine.frontend.renderString(
                    template.html,
                    context
                );
                return template.css
                    ? await applyTemplateCss(rendered, template.css, template.inline_css)
                    : rendered;
        }
    })();

    await send(
        {
            subject: "Passwort zurücksetzen",
            text: `Passwort zurücksetzen: ${url}`,
            html
        },
        recipientData as RecipientData,
        mailboxDefault
    );
}

function getFallbackHtml(url: string): string {
    return `<p>Sie haben angefordert, Ihr Passwort zurückzusetzen.</p>`
        + `<p><a href="${url}">Neues Passwort setzen</a></p>`
        + `<p>Wenn Sie das nicht waren, können Sie diese E-Mail ignorieren.</p>`;
}
