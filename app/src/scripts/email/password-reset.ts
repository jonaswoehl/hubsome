import type {
    MemberTemplate,
    RecipientData,
    ResourceIdentifier,
    SessionId,
    Token,
    User
} from "@types";

import path from "path";

import * as config from "@src/config.js";
import send from "@src/scripts/email/send.js";
import { getMailLocale, renderMailTemplate, translateMail } from "@src/scripts/email/render.js";
import { getBackendMailLocale, translateBackendMail, withBackendMailLocale } from "@src/scripts/email/shared.js";
import session from "@src/scripts/session/index.js";
import core from "@src/scripts/core/index.js";
import { getMailboxForSending } from "./mailbox.js";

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
    const mailboxDefault = getMailboxForSending();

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

    // a user of the backend gets the email in their language, see getBackendMailLocale
    const localeBackend = target === "backend" ? getBackendMailLocale(recipientData as User, context) : null;

    const locale = getMailLocale(context.connection?.request?.locale, (recipientData as MemberTemplate).mail_locale);

    const html = await (async function () {
        switch (target) {
            case "backend":
                return await core.engine.backend.renderViewFromFile(
                    path.join(config.app.root, "views/email/password-reset.hbs"),
                    withBackendMailLocale(context, localeBackend!)
                );
            default:
                return await renderMailTemplate("password_reset", context, locale);
        }
    })();

    await send(
        {
            subject: localeBackend
                ? translateBackendMail("Reset your password", localeBackend)
                : translateMail({ term: "Reset your password", de: "Setze dein Passwort zurück" }, locale),
            text: localeBackend
                ? translateBackendMail("Set a new password with this link: {url}", localeBackend, { url })
                : translateMail({ term: "Set a new password with this link: {url}", de: "Vergib mit diesem Link ein neues Passwort: {url}" }, locale, { url }),
            html
        },
        recipientData as RecipientData,
        mailboxDefault
    );
}
