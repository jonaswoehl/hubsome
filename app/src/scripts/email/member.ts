import type { MemberTemplate, ResourceIdentifier, Setting, Template } from "@types";

import core from "@src/scripts/core/index.js";
import send from "@src/scripts/email/send.js";
import { applyTemplateCss } from "@src/scripts/email/shared.js";
import { getDefault as getTemplateDefault } from "@src/scripts/database/template/shared.js";
import { getDefault as getLocaleDefault, getSupportedOrDefault } from "@src/scripts/locale/request.js";
import { translateFrontendDefault } from "@src/scripts/helper/localize.js";
import { getPersonName } from "@src/scripts/shared/issuer.js";
import { getRootUrl } from "@src/scripts/route/root-url.js";

/**
 * the mails to the members and about them. each is written in the language of its recipient: the one of the request
 * that asked for it, or the one the member signed up in (`mail_locale`), else the default of the instance. hubsome
 * brings its texts in English and German, every other language is translated like the terms of the website
 */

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
    const find = (all: Template[] | null) => all?.find(item => item.type === "view" && item.kind === "email" && item.code === code);
    const template = find(core.cache.core.get<Template>("template", locale)) ?? find(core.cache.core.get<Template>("template"));
    const html = template?.html?.trim()
        ? template.html
        : ((await getTemplateDefault("view", "email", code)).content.find(item => item.type === "html")?.data as string) ?? "";
    const rendered = await core.engine.frontend.renderString(html, {
        ...context,
        connection: { ...context.connection, request: { query: {}, initial: true, ...context.connection?.request, locale } }
    });
    return template?.css?.trim()
        ? await applyTemplateCss(rendered, template.css, template.inline_css)
        : rendered;
}

/** 
 * the context of a mail that no request asked for, e.g. when an account is activated in the backend 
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

function getSiteUrl(path: string): string {
    return `${getRootUrl()}${path}`;
}

const text = {
    welcome: { term: "Welcome to {name}", de: "Willkommen bei {name}" },
    welcome_text: { term: "Hello {first_name}, your account is ready: {url}", de: "Hallo {first_name}, dein Konto ist eingerichtet: {url}" },
    activated: { term: "Your account was activated", de: "Dein Konto wurde freigeschaltet" },
    activated_text: { term: "Hello {first_name}, your account was activated. You can sign in now: {url}", de: "Hallo {first_name}, dein Konto wurde freigeschaltet. Du kannst dich jetzt anmelden: {url}" },
    notice: { term: "New signup: {member}", de: "Neue Registrierung: {member}" },
    notice_pending: { term: "New signup waits for approval: {member}", de: "Neue Registrierung wartet auf Freischaltung: {member}" }
};

/** 
 * the mail to a member who signed up (`member_welcome`), or whose account was activated (`member_activated`) 
 */
export async function sendMemberMail(kind: "welcome" | "activated", member: MemberTemplate, resource: ResourceIdentifier): Promise<void> {
    const setting = core.cache.core.get<Setting>("setting");
    const locale = getMailLocale(member.mail_locale);
    const url = getSiteUrl("/");
    const value = { name: setting.core.link.root.name ?? "", first_name: member.first_name, url };
    const html = await renderMailTemplate(`member_${kind}` as Template["code"], {
        ...getMailContext(),
        // the account without what signs it in
        member: { uuid: member.uuid, first_name: member.first_name, last_name: member.last_name, email: member.email, resource },
        url
    }, locale);
    await send(
        { subject: translateMail(text[kind], locale, value), text: translateMail(text[`${kind}_text`], locale, value), html },
        { email: member.email }
    );
}

/** 
 * tells the address of the settings about a new signup - with the link to the account in the backend 
 */
export async function sendSignupNotice(member: MemberTemplate, resource: ResourceIdentifier): Promise<void> {
    const setting = core.cache.core.get<Setting>("setting");
    const recipient = setting.core.access.frontend.member.mail?.notify?.trim();
    if (!recipient) {
        return;
    }
    const locale = getLocaleDefault();
    const pending = !member.active;
    const url = getSiteUrl(`/${setting.core.link.backend.namespace}/${resource}/edit?uuid=${member.uuid}`);
    const name = `${getPersonName(member)} <${member.email}>`;
    const subject = translateMail(pending ? text.notice_pending : text.notice, locale, { member: getPersonName(member) });
    const html = await renderMailTemplate("member_signup_notice", {
        ...getMailContext(),
        member: { uuid: member.uuid, first_name: member.first_name, last_name: member.last_name, email: member.email, resource },
        pending,
        url
    }, locale);
    await send({ subject, text: `${name}\n${url}`, html }, { email: recipient });
}

/** 
 * sends a mail in the background - the signup or the change it belongs to does not wait for it and does not fail by it 
 */
export function queueMemberMail(promise: Promise<void>, description: string): void {
    promise.catch(error => console.error(`[email/member] ${description} was not sent`, error));
}
