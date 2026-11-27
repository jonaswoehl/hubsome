import type { Template, UserConfig } from "@types";
import type { BackendLocale } from "@src/scripts/locale/backend.js";

import inlineCss from "inline-css";

import * as config from "@src/config.js";
import { getBackendLocale, translate as translateBackend } from "@src/scripts/locale/backend.js";

/**
 * the language of an email to a user of the backend - the one of their config, else the one of the session that asked
 * for it (e.g. the browser on the signin page)
 */
export function getBackendMailLocale(
    recipient: { config?: Partial<UserConfig> | null } | null | undefined,
    context: { connection?: { request?: { locale_backend?: unknown } } } | null | undefined
): BackendLocale {
    const sessionLocale = context?.connection?.request?.locale_backend;
    return getBackendLocale(recipient?.config, typeof sessionLocale === "string" ? sessionLocale : null);
}

/**
 * the context of a backend email in the language of its recipient - the localize helper of the view reads the
 * language from `connection.request.locale_backend`
 */
export function withBackendMailLocale<T extends { connection?: { request?: Record<string, unknown> } }>(
    context: T,
    locale: BackendLocale
): T {
    return {
        ...context,
        connection: {
            ...context.connection,
            request: { ...context.connection?.request, locale_backend: locale }
        }
    };
}

/** a text of a backend email (e.g. the subject) in the language of its recipient */
export function translateBackendMail(term: string, locale: BackendLocale, value?: Record<string, unknown>): string {
    return translateBackend(term, locale, value ?? null);
}

/**
 * adds the css of an email template to the rendered html
 * as most email clients ignore or strip <style> blocks, so the styles are inlined into the style if configured accordingly
 */
export async function applyTemplateCss(
    html: string,
    css: string,
    inline: Template["inline_css"]
): Promise<string> {
    const styleTag = `<style type="text/css">${css}</style>`;
    const htmlWithStyle = html.includes("</head>")
        ? html.replace("</head>", `${styleTag}</head>`)
        : `${styleTag}${html}`;
    if (!inline) {
        return htmlWithStyle;
    }
    return await inlineCss(htmlWithStyle, {
        url: config.app.url,
        applyStyleTags: true,
        removeStyleTags: true,
        // media queries can not be inlined, so they stay in a <style> block
        preserveMediaQueries: true,
        applyLinkTags: false,
        removeLinkTags: true,
        applyWidthAttributes: true
    });
}
