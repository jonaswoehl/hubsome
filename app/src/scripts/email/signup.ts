import type {
    RecipientData,
    ResourceIdentifier,
    SessionId,
    Token
} from "@types";

import send from "@src/scripts/email/send.js";
import { getMailLocale, renderMailTemplate, translateMail } from "@src/scripts/email/render.js";
import session from "@src/scripts/session/index.js";
import core from "@src/scripts/core/index.js";
import { getMailboxForSending } from "./mailbox.js";

/**
 * sends the link that completes a self service registration
 */
export default async function (
    recipientData: RecipientData & {
        first_name?: string | null | undefined;
        last_name?: string | null | undefined;
    },
    tokenData: Token,
    resource: ResourceIdentifier,
    sessionId: SessionId,
    signupPath?: string | null,
    /** the 6-digit code of the same signup, for a browser the link does not open in */
    code?: string | null
): Promise<void> {
    const mailboxDefault = getMailboxForSending();

    const url = session.signup.createUrl(tokenData.token, signupPath);
    const cacheThemeLayout = core.cache.theme.get("layout");
    const layout: string | boolean =
        cacheThemeLayout?.includes("email") ? "email" : false;

    const context = {
        ...core.cache.session.get(sessionId, "frontend"),
        ...{
            layout,
            prevent_callback: true,
            signup: {
                url,
                code: code ?? null,
                token: tokenData,
                issuer: {
                    resource,
                    ...recipientData
                }
            }
        }
    };

    const locale = getMailLocale(context.connection?.request?.locale);
    const html = await renderMailTemplate("signup", context, locale);

    await send(
        {
            subject: translateMail({ term: "Complete your signup", de: "Schließe deine Registrierung ab" }, locale),
            text: translateMail({ term: "Complete your signup with this link: {url}", de: "Schließe deine Registrierung mit diesem Link ab: {url}" }, locale, { url })
                + (code ? `\n${translateMail({ term: "Or enter this code: {code}", de: "Oder gib diesen Code ein: {code}" }, locale, { code })}` : ""),
            html
        },
        recipientData as RecipientData,
        mailboxDefault
    );
}
