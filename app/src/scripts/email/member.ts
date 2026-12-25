import type { MemberTemplate, ResourceIdentifier, Setting, Template } from "@types";

import core from "@src/scripts/core/index.js";
import send from "@src/scripts/email/send.js";
import { getMailContext, getMailLocale, renderMailTemplate, translateMail } from "@src/scripts/email/render.js";
import { getDefault as getLocaleDefault } from "@src/scripts/locale/request.js";
import { getPersonName } from "@src/scripts/shared/issuer.js";
import { getRootUrl } from "@src/scripts/route/root-url.js";

/**
 * the address of a path of the website
 */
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
