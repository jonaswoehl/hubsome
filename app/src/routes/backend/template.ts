import type { HTTPRequest, HTTPResponse, Template } from "@types";
import type { TemplateSampleInvoice } from "@src/scripts/template/sample.js";

import express from "express";

import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";
import { resolveInlineAssets } from "@src/scripts/email/inline-asset.js";
import { isBackendPageAllowed } from "@src/scripts/session/backend-access.js";
import { getTemplatePreview, getTemplatePreviewInvoices, getTemplatePreviewSites, isTemplatePartial, toTemplateDraft } from "@src/scripts/template/preview.js";
import { isTemplateDocument, renderTemplateError, renderTemplateSample } from "@src/scripts/template/render.js";
import { StatusError } from "@src/scripts/shared/status.js";
import { getErrorMessage } from "@src/scripts/shared/status.js";

const router = express.Router();

/**
 * the html of a preview runs on the origin of the backend - without script, in a sandbox of its own: a template is
 * written by any user who may edit templates, its preview is seen by every other one. styles, images and fonts load
 * from anywhere, as an email client loads them
 */
const previewPolicy = [
    "sandbox",
    "default-src 'none'",
    "style-src 'unsafe-inline' https: http: data:",
    "img-src https: http: data: blob:",
    "font-src https: http: data:",
    "frame-ancestors 'self'"
].join("; ");

router.get("/", function (req, res) {
    res.render("site/template/index", {});
});

/**
 * the view to edit a template - of a document with the invoices its preview can be shown with (see
 * `getTemplatePreviewInvoices`), of a partial of the website with the pages it can be shown on
 */
router.get("/edit", function (req: HTTPRequest, res: HTTPResponse) {
    const template = core.cache.core.findResourceByKey<Template>("template", "uuid", String(req.query.uuid ?? ""));
    res.render("site/template/edit", {
        preview_invoice: template ? getTemplatePreviewInvoices(req.session.user?.uuid, template) : null,
        preview_site: template && isTemplatePartial(template) ? getTemplatePreviewSites(template) : null
    });
});

/**
 * the preview of a template (partial content-preview in template/edit): the template rendered with the example data -
 * the content of its editor while the address carries the parameter of the preview and the session has a draft of it
 * , what is saved otherwise. a document is the pdf the instance renders of it - with an invoice of the instance instead
 * of the example one while the address names it (`invoice`, chosen in the preview), for a user who may see the orders
 */
router.get("/preview", async function (req: HTTPRequest, res: HTTPResponse) {
    const uuid = typeof req.query.uuid === "string" ? req.query.uuid : "";
    const template = core.cache.core.findResourceByKey<Template>("template", "uuid", uuid);
    // a draft, kept by no cache
    res.set("Cache-Control", "no-store");
    res.removeHeader("Content-Security-Policy-Report-Only");
    if (!template) {
        res.status(404).set("Content-Security-Policy", previewPolicy).type("html").send(renderTemplateError(`can not find template with uuid ${uuid}`));
        return;
    }
    try {
        const draft = getTemplatePreview(res.locals.session?.id, req.query, template.uuid) ?? toTemplateDraft(template, null, null);
        const rendered = await renderTemplateSample(template, draft, undefined, await findPreviewInvoice(req, template));
        if (rendered.type === "pdf") {
            // the viewer of the browser does not show a pdf in a sandbox - a pdf runs no script of the page anyway
            res.removeHeader("Content-Security-Policy");
            res.set("Content-Security-Policy", "frame-ancestors 'self'");
            res.type("pdf").set("Content-Disposition", `inline; filename="${template.code}.pdf"`).send(rendered.pdf);
            return;
        }
        res.set("Content-Security-Policy", previewPolicy).type("html").send(resolveInlineAssets(rendered.html));
    } catch (error) {
        res.set("Content-Security-Policy", previewPolicy).type("html").send(renderTemplateError(getErrorMessage(error)));
    }
});

/**
 * the invoice of the instance the preview of a document is shown with - null without one in the address, or for
 * another template
 */
async function findPreviewInvoice(req: HTTPRequest, template: Template): Promise<TemplateSampleInvoice | null> {
    const uuid = typeof req.query.invoice === "string" && req.query.invoice ? req.query.invoice : null;
    if (!uuid || !isTemplateDocument(template)) {
        return null;
    }
    if (!isBackendPageAllowed(req.session.user?.uuid, "order")) {
        throw new StatusError(403, "forbidden", "the role may not see the orders and their invoices");
    }
    const invoice = await database.invoice.data.get(uuid);
    if (!invoice) {
        throw new StatusError(404, "not_found", `can not find invoice with uuid ${uuid}`);
    }
    return invoice;
}

export default router;
