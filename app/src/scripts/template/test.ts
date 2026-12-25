/**
 * the test email of a template (template/edit): the template rendered with the example data (see `render`), from the
 * content of the editor, sent by the default mailbox to the users the user chooses - themselves by default. a document
 * (the invoice) comes as the pdf attached to it. nothing is saved
 */

import type { Template } from "@types";

import escapeHtml from "escape-html";

import send from "@src/scripts/email/send.js";
import { htmlToPlain } from "@src/scripts/shared/convert.js";
import { isEmail } from "@src/scripts/shared/email.js";
import { getDefault as getLocaleDefault } from "@src/scripts/locale/request.js";
import { renderTemplateSample, type TemplateDraft } from "@src/scripts/template/render.js";

/** the kinds of templates a test email is sent for - those hubsome sends or attaches */
export const templateTestKind: Template["kind"][] = ["email", "document"];

/**
 * whether a test email can be sent for a template
 */
export function canSendTemplateTest(template: Pick<Template, "kind">): boolean {
    return templateTestKind.includes(template.kind);
}

/**
 * sends the test email of a template to addresses, one mail each - its subject and text in the language of the backend
 * of the user who sends it (`translate`), the template itself in the default language of the website. it is rendered
 * once for all
 */
export async function sendTemplateTest(
    template: Pick<Template, "type" | "kind" | "code" | "name">,
    draft: TemplateDraft,
    recipient: string[],
    translate: (term: string, value?: Record<string, unknown>) => string
): Promise<void> {
    const email = recipient.map(item => item.trim());
    if (!email.length || !email.every(isEmail)) {
        throw "no valid email address for the test";
    }
    if (!canSendTemplateTest(template)) {
        throw `a template of the kind ${template.kind} is not sent - only ${templateTestKind.join(", ")}`;
    }
    const locale = getLocaleDefault();
    const subject = translate("Test email: {name}", { name: template.name });
    const rendered = await renderTemplateSample(template, draft, locale);
    if (rendered.type === "pdf") {
        const text = translate("The document {name}, rendered with example data, is attached.", { name: template.name });
        for (const item of email) {
            await send({
                subject,
                text,
                html: `<p>${escapeHtml(text)}</p>`,
                attachments: [{ filename: `${template.code}.pdf`, content: rendered.pdf, contentType: "application/pdf" }]
            }, { email: item });
        }
        return;
    }
    const text = htmlToPlain(rendered.html);
    for (const item of email) {
        await send({ subject, text, html: rendered.html }, { email: item });
    }
}
