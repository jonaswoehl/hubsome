/**
 * the preview of a template (template/edit): the template rendered with the example data in an iframe next to the
 * editor, with the content as it is in the editor - nothing is saved. every change is kept on the server for the
 * session of the user by the listener template/preview, the address of the preview (`/<namespace>/template/preview`)
 * renders it while it carries the parameter of the preview (see shared/preview). the listener is only bound in the
 * view to edit the template, so a session has a draft of a template only if its user may edit it
 */

import type { EditorContent, InvoiceType, Order, ResourceUUID, SessionId, Setting, Template } from "@types";
import type { TemplateDraft } from "@src/scripts/template/render.js";

import core from "@src/scripts/core/index.js";
import { isBackendPageAllowed } from "@src/scripts/session/backend-access.js";
import { isTemplateDocument } from "@src/scripts/template/render.js";
import { createPreviewDraft, previewQueryName } from "@src/scripts/shared/preview.js";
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
