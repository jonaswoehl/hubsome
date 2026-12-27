/**
 * the preview and the test email of a template (template/preview, template/render, template/test) and the preview of
 * an item of a custom resource on its render template (editor/item-preview). run with `npm test` after a build
 * (`node --test` on the compiled files). the fields and the items come from the core cache
 */
import { beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";

// the hooks only load after the core (circular imports)
import "../scripts/core/index.js";
import type { EditorContent, Template } from "@src/types/index.js";
import { toEditorPartial } from "../scripts/editor/card-partial.js";
import { previewQueryName } from "../scripts/shared/preview.js";
import { getPartialPreview, getTemplatePreview, getTemplatePreviewInvoices, getTemplatePreviewSites, isTemplatePartial, setTemplatePreview, toTemplateDraft } from "../scripts/template/preview.js";
import { isTemplateDocument, renderTemplateError } from "../scripts/template/render.js";
import { canSendTemplateTest, sendTemplateTest } from "../scripts/template/test.js";
import { getItemPreview, setItemPreview, toItemPreview } from "../scripts/editor/item-preview.js";
import { resetCache, seedCache, setting } from "./support/cache.js";

const saved: Pick<Template, "content" | "inline_css"> = {
    content: [{ type: "html", data: "<p>saved</p>" }] as EditorContent[],
    inline_css: true
};

describe("the draft of a template", function () {
    it("takes the content of the editor and its inline css", function () {
        const draft = toTemplateDraft(saved, JSON.stringify([{ type: "html", data: "<p>draft</p>" }]), false);
        assert.equal(draft.content[0]?.data, "<p>draft</p>");
        assert.equal(draft.inline_css, false);
    });

    it("keeps what is saved for a value the view has not sent", function () {
        const draft = toTemplateDraft(saved, null, null);
        assert.equal(draft.content[0]?.data, "<p>saved</p>");
        assert.equal(draft.inline_css, true);
    });

    it("shows a draft only to its session and only with the parameter of the preview", function () {
        const draft = toTemplateDraft(saved, null, null);
        setTemplatePreview("session-a", "template-1", draft);
        const query = { [previewQueryName.content]: "1" };
        assert.deepEqual(getTemplatePreview("session-a", query, "template-1"), draft);
        assert.equal(getTemplatePreview("session-b", query, "template-1"), null);
        assert.equal(getTemplatePreview("session-a", {}, "template-1"), null);
        assert.equal(getTemplatePreview("session-a", query, "template-2"), null);
    });
});

describe("the rendering of a template", function () {
    it("makes a pdf of a view of a document only", function () {
        assert.equal(isTemplateDocument({ type: "view", kind: "document" }), true);
        assert.equal(isTemplateDocument({ type: "partial", kind: "document" }), false);
        assert.equal(isTemplateDocument({ type: "view", kind: "email" }), false);
    });

    it("escapes the error it shows in a document of its own", function () {
        const html = renderTemplateError("Parse error on line 1: <script>");
        assert.match(html, /^<!DOCTYPE html>/);
        assert.match(html, /&lt;script&gt;/);
        assert.doesNotMatch(html, /<script>/);
    });
});

describe("the preview of a partial of the website", function () {
    const partial = (code: string, html: string = "", kind: string = "site") => ({ uuid: `uuid-${code}`, type: "partial", kind, code, html });
    const page = (slug: string, html: string = "", data: Record<string, unknown> = {}) => ({ _resource: "page", uuid: slug, slug, title: slug, url: slug === "index" ? "/" : `/${slug}`, html, published: true, restricted: false, ...data });
    const names = (code: string) => getTemplatePreviewSites({ uuid: `uuid-${code}`, code }).map(item => item.title);

    beforeEach(() => {
        resetCache();
        seedCache({
            template: [partial("header", "{{> logo}}"), partial("logo"), partial("logo_small"), partial("banner"), partial("box", "{{#if a}}{{>banner size=1}}{{/if}}"), partial("mail", "", "email")],
            page: [
                page("about", "{{> box}}"),
                page("hidden", "{{> banner}}", { published: false }),
                page("members", "{{> banner}}", { restricted: true }),
                page("index", "{{#> banner}}{{/banner}}"),
                page("other", "<p>banner</p> {{> logo_small}}")
            ],
            post: [{ ...page("news", "{{> 'banner'}}"), _resource: "post" }]
        });
    });

    it("is for the partials of the website", function () {
        assert.equal(isTemplatePartial({ type: "partial", kind: "site" }), true);
        assert.equal(isTemplatePartial({ type: "partial", kind: "email" }), false);
        assert.equal(isTemplatePartial({ type: "view", kind: "site" }), false);
    });

    it("is offered on the open pages that include it, also within another partial - the start page first", function () {
        assert.deepEqual(names("banner"), ["index", "about", "news"]);
        assert.deepEqual(names("logo_small"), ["other"]);
        assert.equal(getTemplatePreviewSites({ uuid: "uuid-banner", code: "banner" })[0]!.url, `/?${new URLSearchParams({ [previewQueryName.template]: "uuid-banner" })}`);
    });

    it("is offered on the pages that show it with the card, also within another partial", function () {
        const card = (code: string) => toEditorPartial(`uuid-${code}`);
        seedCache({
            template: [partial("banner"), partial("box", card("banner")), partial("loop", card("loop"))],
            page: [page("about", card("box")), page("index", card("banner")), page("other", card("loop"))],
            post: []
        });
        assert.deepEqual(names("banner"), ["index", "about"]);
        assert.deepEqual(names("loop"), ["other"]);
    });

    it("is offered on every open page while no content includes it", function () {
        assert.deepEqual(names("logo"), ["index", "about", "other"]);
    });

    it("has the draft of its session only, with the cards marked", async function () {
        const query = { [previewQueryName.content]: "1", [previewQueryName.template]: "uuid-banner" };
        setTemplatePreview("session-a", "uuid-banner", { content: [{ id: "banner01", type: "html", data: "<p>Draft</p>" }, { id: "banner02", type: "css", data: "p { color: red; }" }, { id: "banner03", type: "js", data: "run();" }] as EditorContent[], inline_css: false });
        assert.deepEqual(await getPartialPreview("session-a", query), { code: "banner", html: "<!-- hubsome:card banner01 --><p>Draft</p><!-- /hubsome:card banner01 -->", css: "p { color: red; }", js: "run();" });
        assert.equal(await getPartialPreview("session-b", query), null);
        assert.equal(await getPartialPreview("session-a", { [previewQueryName.template]: "uuid-banner" }), null);
        assert.equal(await getPartialPreview("session-a", { [previewQueryName.content]: "1" }), null);
        setTemplatePreview("session-a", "uuid-mail", { content: [], inline_css: false });
        assert.equal(await getPartialPreview("session-a", { ...query, [previewQueryName.template]: "uuid-mail" }), null);
    });
});

describe("the invoices the preview of a document can be shown with", function () {
    const document = { uuid: "template-1", type: "view", kind: "document" } as const;

    beforeEach(() => {
        resetCache();
        seedCache({
            setting: setting({ core: { link: { root: { url: "" }, backend: { namespace: "admin" } } } }),
            role: [
                { uuid: "role-order", administrator: false, component: [{ code: "order" }] },
                { uuid: "role-page", administrator: false, component: [{ code: "page" }] }
            ],
            user: [{ uuid: "user-order", role_uuid: "role-order" }, { uuid: "user-page", role_uuid: "role-page" }],
            order: [
                {
                    uuid: "order-1",
                    invoice_name: "Erika Mustermann",
                    email: "erika@example.com",
                    invoice: [
                        { uuid: "invoice-1", reference_number: "RE-1", type: "invoice", invoice_uuid: null, created_at: new Date("2026-01-01") },
                        { uuid: "invoice-2", reference_number: "ST-1", type: "cancellation", invoice_uuid: "invoice-1", created_at: new Date("2026-01-03") }
                    ]
                },
                {
                    uuid: "order-2",
                    invoice_name: null,
                    email: "max@example.com",
                    invoice: [{ uuid: "invoice-3", reference_number: "RE-2", type: "invoice", invoice_uuid: null, created_at: new Date("2026-01-02") }]
                },
                { uuid: "order-3", invoice_name: null, email: null, invoice: null }
            ]
        });
    });

    it("lists the latest first, with the address of the preview", function () {
        assert.deepEqual(getTemplatePreviewInvoices("user-order", document), [
            { url: "/admin/template/preview?uuid=template-1&invoice=invoice-2", reference_number: "ST-1", type: "cancellation", name: "Erika Mustermann" },
            { url: "/admin/template/preview?uuid=template-1&invoice=invoice-3", reference_number: "RE-2", type: "invoice", name: "max@example.com" },
            { url: "/admin/template/preview?uuid=template-1&invoice=invoice-1", reference_number: "RE-1", type: "invoice", name: "Erika Mustermann" }
        ]);
    });

    it("offers none to a role that may not see the orders, nor for a template that is no document", function () {
        assert.equal(getTemplatePreviewInvoices("user-page", document), null);
        assert.equal(getTemplatePreviewInvoices(null, document), null);
        assert.equal(getTemplatePreviewInvoices("user-order", { ...document, kind: "email" }), null);
    });
});

describe("the test email of a template", function () {
    const translate = (term: string) => term;
    const draft = toTemplateDraft(saved, null, null);

    it("is sent for emails and documents only", function () {
        assert.equal(canSendTemplateTest({ kind: "email" }), true);
        assert.equal(canSendTemplateTest({ kind: "document" }), true);
        assert.equal(canSendTemplateTest({ kind: "site" }), false);
    });

    it("refuses an address that is none, before it renders anything", async function () {
        await assert.rejects(
            sendTemplateTest({ type: "view", kind: "email", code: "signin", name: "Signin" }, draft, [], translate),
            /no valid email address/
        );
        await assert.rejects(
            sendTemplateTest({ type: "view", kind: "email", code: "signin", name: "Signin" }, draft, ["me@example.com", "no address"], translate),
            /no valid email address/
        );
    });

    it("refuses a template of a kind that is not sent", async function () {
        await assert.rejects(
            sendTemplateTest({ type: "view", kind: "site", code: "teaser", name: "Teaser" }, draft, ["me@example.com"], translate),
            /is not sent/
        );
    });
});

describe("the preview of an item on its render template", function () {
    beforeEach(() => {
        resetCache();
        seedCache({
            setting: setting(),
            field: [
                { code: "headline", type: "text", resource: "event" },
                { code: "seats", type: "integer", resource: "event" },
                { code: "price", type: "decimal", resource: "event" },
                { code: "sold_out", type: "boolean", resource: "event" },
                { code: "meta", type: "json", resource: "event" },
                { code: "venue", type: "select", resource: "event", source_resource: "venue" },
                { code: "speaker", type: "multi_select", resource: "event", source_resource: "speaker" },
                { code: "poster", type: "media", resource: "event" },
                { code: "headline", type: "text", resource: "other" }
            ],
            venue: [{ uuid: "v1", name: "Hall" }],
            speaker: [{ uuid: "s1", name: "Ada" }, { uuid: "s2", name: "Grace" }]
        });
    });

    it("gives the values of the form as the theme gets them", async function () {
        const value = await toItemPreview("event", {
            headline: "Draft",
            seats: "120",
            price: "",
            sold_out: true,
            meta: "{\"a\":1}",
            venue: "v1",
            speaker: "s2,s1:speaker,unknown"
        });
        assert.equal(value.headline, "Draft");
        assert.equal(value.seats, 120);
        assert.equal(value.price, null);
        assert.equal(value.sold_out, true);
        assert.deepEqual(value.meta, { a: 1 });
        assert.deepEqual(value.venue, { uuid: "v1", name: "Hall" });
        assert.deepEqual((value.speaker as { uuid: string }[]).map(item => item.uuid), ["s2", "s1"]);
    });

    it("keeps the saved value of a field the form does not send, can not read or uploads at once", async function () {
        const value = await toItemPreview("event", { meta: "{\"a\":", poster: "x", query: "search", slug: "other" });
        assert.deepEqual(value, {});
    });

    it("shows a draft only to its session, for its item and with the parameter of the preview", function () {
        setItemPreview("session-a", "event", "e1", { headline: "Draft" });
        const query = { [previewQueryName.content]: "1" };
        assert.deepEqual(getItemPreview("session-a", query, "event", "e1"), { headline: "Draft" });
        assert.equal(getItemPreview("session-b", query, "event", "e1"), null);
        assert.equal(getItemPreview("session-a", query, "event", "e2"), null);
        assert.equal(getItemPreview("session-a", null, "event", "e1"), null);
    });
});
