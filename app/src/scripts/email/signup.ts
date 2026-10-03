import type {
    Mailbox,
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
    signupPath?: string | null
): Promise<void> {
    const mailboxDefault =
        core.cache.core.get<Mailbox>("mailbox")?.find(function (item) {
            return item.default == true;
        }) ?? null;
    if (!mailboxDefault) {
        throw "no default mailbox found";
    }

    const url = session.signupUrl.create(tokenData.token, signupPath);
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
            return getFallbackHtml(url);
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
            subject: "Registrierung abschließen",
            text: `Registrierung abschließen: ${url}`,
            html
        },
        recipientData as RecipientData,
        mailboxDefault
    );
}

function getFallbackHtml(url: string): string {
    return `<p>Sie haben sich registriert.</p>`
        + `<p><a href="${url}">Registrierung abschließen</a></p>`
        + `<p>Wenn Sie das nicht waren, können Sie diese E-Mail ignorieren.</p>`;
}
