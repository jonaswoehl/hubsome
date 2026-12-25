import type { InvoiceData, InvoiceType, Setting, Template } from "@types";

import escapeHtml from "escape-html";

import core from "@src/scripts/core/index.js";
import { getDefault as getTemplateDefault } from "@src/scripts/database/template/shared.js";
import { translateFrontendDefault } from "@src/scripts/helper/localize.js";

/**
 * the document of an invoice - the template `invoice` of the kind `document`, which can be changed in the backend,
 * rendered with `invoice` (see `InvoiceData`, with its `reference_number` and `type`). `source`: the html and css to
 * render instead of the template, e.g. the content of the editor in the preview of a template (template/edit)
 */
export async function renderInvoicePdf(
    invoice: { reference_number: string; type: InvoiceType; data: InvoiceData },
    source?: { html: string; css: string | null }
): Promise<Buffer> {
    const { data } = invoice;
    const template = core.cache.core.get<Template>("template")?.find(function (item) {
        return item.type === "view" && item.kind === "document" && item.code === "invoice";
    });
    // without a template of its own the default - its html and its css, which are cards of their own
    const { html, css } = source
        ?? (template?.html?.trim() ? { html: template.html, css: template.css } : await getDefaultDocument());
    const setting = core.cache.core.get<Setting>("setting");
    const context = {
        setting,
        site: { name: setting.core.link.root.name, url: { root: setting.core.link.root } },
        connection: { request: { locale: data.locale, query: {}, initial: true } },
        invoice: { ...data, reference_number: invoice.reference_number, type: invoice.type },
        layout: false,
        prevent_callback: true
    };
    const page = escapeHtml(translateFrontendDefault("Page {page} of {total}", data.locale, { de: "Seite {page} von {total}" }))
        .replace("{page}", '<span class="pageNumber"></span>')
        .replace("{total}", '<span class="totalPages"></span>');
    const pdf = await core.engine.frontend.renderToFile("pdf", context, {
        html,
        ...(css?.trim() ? { css } : {}),
        // no header - without one chromium prints the title and the date
        header: "<span></span>",
        footer: `<div style="width: 100%; padding: 0 20mm; font: 7pt Helvetica, Arial, sans-serif; color: #666; text-align: right;">{{invoice.reference_number}} · ${page}</div>`,
        format: "A4",
        orientation: "portrait",
        // the template is edited in the backend - a path in it must not read a file of the server
        read_files: false
    });
    return pdf as Buffer;
}

/**
 * the html and the css of the default invoice (`default/view/document/invoice.hbs` and `.css`)
 */
async function getDefaultDocument(): Promise<{ html: string; css: string | null }> {
    const { content } = await getTemplateDefault("view", "document", "invoice");
    const of = (type: string) => content.find(item => item.type === type)?.data as string | undefined;
    return { html: of("html") ?? "", css: of("css") ?? null };
}
