import type {
    RecipientData,
    ResourceIdentifier,
    SessionId,
    Template,
    Token
} from "@types";

import send from "@src/scripts/email/send.js";
import { applyTemplateCss } from "@src/scripts/email/shared.js";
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

    const html = await (async function () {
        const template = core.cache.core
            .get<Template>("template")
            ?.find(function (item) {
                return (
                    item.type === "view" &&
                    item.kind === "email" &&
                    item.code === "signup"
                );
            });
        if (!template?.html) {
            return getFallbackHtml(url, code ?? null);
        }
        const rendered = await core.engine.frontend.renderString(
            template.html,
            context
        );
        return template.css
            ? await applyTemplateCss(rendered, template.css, template.inline_css)
            : rendered;
    })();

    await send(
        {
            subject: "Complete your signup",
            text: `Complete your signup: ${url}${code ? `\nOr enter this code: ${code}` : ""}`,
            html
        },
        recipientData as RecipientData,
        mailboxDefault
    );
}

function getFallbackHtml(url: string, code: string | null): string {
    return `<p>You signed up.</p>`
        + `<p><a href="${url}">Complete your signup</a></p>`
        + (code ? `<p>Or enter this code: <strong>${code}</strong></p>` : "")
        + `<p>If this was not you, you can ignore this email.</p>`;
}
