/**
 * the preview of a template (template/edit): the template rendered with the example data in an iframe next to the
 * editor, with the content as it is in the editor - nothing is saved. every change is kept on the server for the
 * session of the user by the listener template/preview, the address of the preview (`/<namespace>/template/preview`)
 * renders it while it carries the parameter of the preview (see shared/preview). the listener is only bound in the
 * view to edit the template, so a session has a draft of a template only if its user may edit it
 *
 * a partial of the website is shown where it is used instead: on a page of the website, rendered with the draft in its
 * place (`getPartialPreview`, routes/frontend/site) - with the layout, the styles, the scripts and the data of the page
 */

import type { EditorContent, InvoiceType, Order, Page, Post, ResourceUUID, SessionId, Setting, Site, Template } from "@types";
import type { TemplateDraft } from "@src/scripts/template/render.js";

import core from "@src/scripts/core/index.js";
import { isBackendPageAllowed } from "@src/scripts/session/backend-access.js";
import { isTemplateDocument } from "@src/scripts/template/render.js";
import { createPreviewDraft, previewQueryName } from "@src/scripts/shared/preview.js";
import { includesEditorPartial } from "@src/scripts/editor/card-partial.js";
import { sanitizeEditorWrite } from "@src/scripts/shared/sanitize.js";

/** an invoice of the instance the preview of a document can be shown with, instead of the example data */
export type TemplatePreviewInvoice = {
    /** the address of the preview with the invoice */
    url: string;
    reference_number: string;
    type: InvoiceType;
    /** the name on the invoice address of the order, its email without one */
    name: string | null;
};

/** a page or post the preview of a partial can be shown on */
export type TemplatePreviewSite = {
    /** the address of the page, with the parameter that names the partial */
    url: string;
    title: string;
};

/** the most invoices the preview of a document offers - the latest ones */
const previewInvoiceLimit = 50;

/** the content and the css setting of the editor, by session and template */
const draft = createPreviewDraft<TemplateDraft>();

/**
 * keeps the content of the editor of a template for the preview of a session - cleaned as it would be saved
 */
export function setTemplatePreview(sessionId: SessionId, uuid: ResourceUUID, value: TemplateDraft): void {
    draft.set(sessionId, uuid, value);
}

/**
 * the draft of a template for a request - null without the parameter of the preview, or without a draft of the
 * session for this template (the preview then shows what is saved)
 */
export function getTemplatePreview(sessionId: SessionId | null | undefined, query: Record<string, unknown> | null | undefined, uuid: ResourceUUID): TemplateDraft | null {
    if (!sessionId || query?.[previewQueryName.content] === undefined) {
        return null;
    }
    return draft.get(sessionId, uuid);
}

/**
 * the draft of a template from the values of its view - the content of the editor (its hidden input, as json) and
 * "Inline CSS", cleaned as they would be saved. a value the view has not sent yet is the saved one: the editor writes
 * its value once it is set up
 */
export function toTemplateDraft(template: Pick<Template, "content" | "inline_css">, content: string | null | undefined, inlineCss: boolean | null | undefined): TemplateDraft {
    const parsed: unknown = content ? JSON.parse(content) : template.content;
    return {
        content: sanitizeEditorWrite(Array.isArray(parsed) ? parsed as EditorContent[] : []),
        inline_css: typeof inlineCss === "boolean" ? inlineCss : template.inline_css
    };
}

/**
 * the address of the preview of a template in the backend - without the parameter of the preview, which the iframe adds
 */
export function getTemplatePreviewUrl(uuid: ResourceUUID): string {
    const namespace = core.cache.core.get<Setting>("setting").core.link.backend.namespace;
    return `/${namespace}/template/preview?uuid=${encodeURIComponent(uuid)}`;
}

/**
 * the invoices the preview of a document (the template of an invoice) can be shown with instead of the example data -
 * the latest first, from the orders of the cache. null for another template, while there is none, and for a user whose
 * role may not see the orders: an invoice holds the data of a customer
 */
export function getTemplatePreviewInvoices(userUuid: ResourceUUID | null | undefined, template: Pick<Template, "uuid" | "type" | "kind">): TemplatePreviewInvoice[] | null {
    if (!isTemplateDocument(template) || !isBackendPageAllowed(userUuid, "order")) {
        return null;
    }
    const url = getTemplatePreviewUrl(template.uuid);
    const list = (core.cache.core.get<Order>("order") ?? [])
        .flatMap(order => (order.invoice ?? []).map(invoice => ({ order, invoice })))
        .sort((a, b) => new Date(b.invoice.created_at).getTime() - new Date(a.invoice.created_at).getTime())
        .slice(0, previewInvoiceLimit)
        .map(({ order, invoice }) => ({
            url: `${url}&invoice=${encodeURIComponent(invoice.uuid)}`,
            reference_number: invoice.reference_number,
            type: invoice.type,
            name: order.invoice_name ?? order.email ?? null
        }));
    return list.length > 0 ? list : null;
}

/**
 * whether a template is a part of the website - its preview is a page of the website then
 */
export function isTemplatePartial(template: Pick<Template, "type" | "kind">): boolean {
    return template.type === "partial" && template.kind === "site";
}

/**
 * the partials a partial is on the website by: itself and those that include it, also by another one
 */
function getPartialUser(template: Pick<Template, "uuid" | "code">): Pick<Template, "uuid" | "code">[] {
    const partial = (core.cache.core.get<Template>("template") ?? []).filter(item => item.type === "partial");
    const user = [template];
    // grows while it is walked, so the partials around the ones found are looked for as well
    for (const current of user) {
        for (const item of partial) {
            if (!user.some(entry => entry.uuid === item.uuid) && includesPartial(item.html, current)) {
                user.push(item);
            }
        }
    }
    return user;
}

/**
 * whether the html of a template includes a partial - by its name (`{{> name}}` or `{{#> name}}`) or with the card "partial"
 */
function includesPartial(html: string | null | undefined, { uuid, code }: Pick<Template, "uuid" | "code">): boolean {
    const name = code.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return !!html && (includesEditorPartial(html, uuid) || new RegExp(`\\{\\{~?\\s*#?>\\s*["']?${name}["']?(?=[\\s}~])`).test(html));
}

/**
 * the pages the preview of a partial can be shown on, the first one is where it opens: those whose content includes it
 * (also within another partial), else every page - the views of the theme may include it, e.g. a header. the start page
 * comes first. only what every visitor may open: the preview of a partial gives no access to a page
 */
export function getTemplatePreviewSites(template: Pick<Template, "uuid" | "code">): TemplatePreviewSite[] {
    const isOpen = (item: Site) => item.published && !item.restricted && !!item.url;
    const page = (core.cache.core.get<Page>("page") ?? []).filter(isOpen);
    const post = (core.cache.core.get<Post>("post") ?? []).filter(isOpen);
    const user = getPartialUser(template);
    const used = [...page, ...post].filter(item => user.some(entry => includesPartial(item.html, entry)));
    return (used.length > 0 ? used : page)
        .sort((a, b) => Number(b.slug === "index") - Number(a.slug === "index"))
        .map(item => ({
            url: `${item.url}?${new URLSearchParams({ [previewQueryName.template]: template.uuid })}`,
            title: item.title
        }));
}

/**
 * the partial a page of the website is rendered with for a request - its name and the html, css and js of the draft of the
 * session, null without the parameters of the preview or without a draft. its cards are marked, so the preview links
 * them with the editor. `text`: their texts as well (see `applyContentPreview` of editor/preview)
 */
export async function getPartialPreview(
    sessionId: SessionId | null | undefined,
    query: Record<string, unknown> | null | undefined,
    option: { text?: boolean } = {}
): Promise<{ code: string; html: string; css: string | null; js: string | null } | null> {
    const uuid = query?.[previewQueryName.template];
    const value = typeof uuid === "string" ? getTemplatePreview(sessionId, query, uuid) : null;
    const template = value ? core.cache.core.findResourceByKey<Template>("template", "uuid", uuid as string) : null;
    if (!value || !template || !isTemplatePartial(template)) {
        return null;
    }
    // loaded when needed, as `editor/editor` does: the cards load before the engine the conversion needs
    const { compileEditorContent } = await import("../shared/convert.js");
    const { html, css, js } = await compileEditorContent(value.content, { marker: true, text: option.text === true });
    return { code: template.code, html: html ?? "", css, js };
}
