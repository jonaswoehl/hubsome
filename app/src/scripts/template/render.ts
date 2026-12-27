/**
 * a template rendered with the example data (see `sample`) - for its preview and its test email (template/edit),
 * from the content of the editor, saved or not. it is rendered as hubsome renders it: a view of an email with the
 * engine of the website and its css (inlined, if the template says so), a view of a document (the invoice) as the pdf
 * hubsome makes of it, a layout around an example view, a partial and a template of a page or post on their own
 */

import type { EditorContent, Template } from "@types";

import escapeHtml from "escape-html";

import core from "@src/scripts/core/index.js";
import { applyTemplateCss } from "@src/scripts/email/shared.js";
import { renderInvoicePdf } from "@src/scripts/invoice/render.js";
import { getDefault as getLocaleDefault } from "@src/scripts/locale/request.js";
import { getSampleInvoice, getTemplateSampleContext, type TemplateSampleInvoice } from "@src/scripts/template/sample.js";

/** what of a template is rendered - its content and its css setting, as the editor has them */
export type TemplateDraft = {
    content: EditorContent[];
    inline_css: Template["inline_css"];
};

export type TemplateRendered =
    | { type: "html"; html: string }
    | { type: "pdf"; pdf: Buffer };

/**
 * whether a template is rendered as a document of its own (a pdf) - a view of the kind `document`
 */
export function isTemplateDocument(template: Pick<Template, "type" | "kind">): boolean {
    return template.type === "view" && template.kind === "document";
}

/**
 * renders a template with the example data, in a language of the website (its default one without). a document with
 * `invoice` instead of the example invoice - one of the instance, chosen in the preview, in its own language
 */
export async function renderTemplateSample(
    template: Pick<Template, "type" | "kind">,
    draft: TemplateDraft,
    locale: string = getLocaleDefault(),
    invoice: TemplateSampleInvoice | null = null
): Promise<TemplateRendered> {
    // loaded when needed, as `editor/editor` does: the cards load before the engine the conversion needs
    const { compileEditorContent } = await import("../shared/convert.js");
    const { html, css } = await compileEditorContent(draft.content, { asset: false });
    if (isTemplateDocument(template)) {
        return { type: "pdf", pdf: await renderInvoicePdf(invoice ?? getSampleInvoice(locale), { html: html ?? "", css }) };
    }
    const context = getTemplateSampleContext(locale);
    const rendered = await core.engine.frontend.renderString(html ?? "", template.type === "layout"
        // a layout puts a view where it says {{{view}}}
        ? { ...context, view: getSampleView(locale) }
        : context);
    const document = toDocument(rendered, locale);
    return {
        type: "html",
        html: css?.trim()
            ? await applyTemplateCss(document, css, template.kind === "email" && draft.inline_css)
            : document
    };
}

/**
 * a page that tells why a template could not be rendered - in the preview instead of the template
 */
export function renderTemplateError(message: string, locale: string = getLocaleDefault()): string {
    return toDocument(`<pre style="margin: 1rem; white-space: pre-wrap; font: 0.875rem/1.5 ui-monospace, monospace; color: #b42318;">${escapeHtml(message)}</pre>`, locale);
}

/**
 * html that is no document of its own (a view of an email, a partial) in one - as an email client shows it
 */
function toDocument(html: string, locale: string): string {
    if (/<html[\s>]/i.test(html)) {
        return html;
    }
    return `<!DOCTYPE html><html lang="${escapeHtml(locale)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head><body>${html}</body></html>`;
}

/**
 * the view a layout is shown around - a heading and a paragraph
 */
function getSampleView(locale: string): string {
    return locale.startsWith("de")
        ? "<h1>Beispielinhalt</h1><p>Hier steht der Inhalt einer E-Mail, die dieses Layout verwendet.</p>"
        : "<h1>Example content</h1><p>The content of an email that uses this layout goes here.</p>";
}
