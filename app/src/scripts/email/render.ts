import type { Setting, Template } from "@types";

import { applyTemplateCss } from "@src/scripts/email/shared.js";
import core from "@src/scripts/core/index.js";
import { toEditorCardDocument } from "@src/scripts/editor/card-asset.js";
import { getDefault as getTemplateDefault } from "@src/scripts/database/template/shared.js";
import { getSupportedOrDefault } from "@src/scripts/locale/request.js";
import { translateFrontendDefault } from "@src/scripts/helper/localize.js";

/**
 * the mails hubsome sends are written in the language of their recipient: the one of the request that asked for it,
 * or the one stored with them (e.g. `mail_locale` of a member, `locale` of an order), else the default of the instance.
 * hubsome brings its texts in English and German, every other language is translated like the terms of the website
 */

/**
 * the email template (type `view`) of a code - the one of the language, else the one without
 */
function findMailTemplate(code: Template["code"], locale?: string): Template | undefined {
    const find = (all: Template[] | null) => all?.find(item => item.type === "view" && item.kind === "email" && item.code === code);
    return (locale ? find(core.cache.core.get<Template>("template", locale)) : undefined) ?? find(core.cache.core.get<Template>("template"));
}

/**
 * the html of a template with its css - inlined, if the template says so
 */
async function applyCss(rendered: string, template: Template | undefined): Promise<string> {
    return template?.css?.trim()
        ? await applyTemplateCss(rendered, template.css, template.inline_css)
        : rendered;
}

/**
 * a language the instance offers - the first one of the candidates, else its default
 */
export function getMailLocale(...candidate: (string | null | undefined)[]): string {
    return getSupportedOrDefault(...candidate);
}

/**
 * a text hubsome brings in English and German, with its `{name}` placeholders filled
 */
export function translateMail(text: { term: string; de: string }, locale: string, value: Record<string, string> = {}): string {
    const translated = translateFrontendDefault(text.term, locale, { de: text.de });
    return translated.replace(/\{(\w+)\}/g, (match, key: string) => value[key] ?? match);
}

/**
 * the html of a mail template in a language - the one of the backend, else the one hubsome brings
 */
export async function renderMailTemplate(code: Template["code"], context: Record<string, any>, locale: string): Promise<string> {
    const template = findMailTemplate(code, locale);
    const html = template?.html?.trim()
        ? template.html
        : ((await getTemplateDefault("view", "email", code)).content.find(item => item.type === "html")?.data as string) ?? "";
    const rendered = await core.engine.frontend.renderString(html, {
        ...context,
        connection: { ...context.connection, request: { query: {}, initial: true, ...context.connection?.request, locale } }
    });
    return await applyCss(toEditorCardDocument(rendered), template);
}

/**
 * the context of a mail that no request asked for, e.g. when an account is activated in the backend or an order is
 * made - in the email layout of the theme, if it has one
 */
export function getMailContext(): Record<string, any> {
    const setting = core.cache.core.get<Setting>("setting");
    return {
        setting,
        site: { name: setting.core.link.root.name, url: { root: setting.core.link.root } },
        layout: core.cache.theme.get("layout")?.includes("email") ? "email" : false,
        prevent_callback: true
    };
}

/**
 * renders an email template of the kind `email` (type `view`) by its code - for the extensions (`email.render` of the
 * context), with the context they give and without a layout
 */
export default async function (
    code: Template["code"],
    context: Record<string, any>
): Promise<string> {
    const template = findMailTemplate(code);
    if (!template?.html) {
        throw `can not find view template for email ${code}`;
    }
    const rendered = await core.engine.frontend.renderString(template.html, {
        ...context,
        // a mail is rendered on its own - no layout of a page around it, no callbacks to a client
        layout: false,
        prevent_callback: true
    });
    return await applyCss(toEditorCardDocument(rendered), template);
}
