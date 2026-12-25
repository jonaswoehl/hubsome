/**
 * the cards of the editor: what is stored, what is rendered and what a writer that is not trusted may write.
 * run with `npm test` after a build (`node --test` on the compiled files)
 */
import { describe, it, afterEach } from "node:test";
import assert from "node:assert/strict";

import {
    clearEditorCardRegistered,
    createEditorCardRenderContext,
    editorCardHtml,
    escapeCardText,
    getEditorCardDefinition,
    getEditorCardList,
    getEditorCardText,
    hasEditorCardRegistered,
    editorDepthDefault,
    editorDepthLimit,
    getEditorCardStylesheet,
    normalizeEditorCardData,
    registerEditorCard,
    removeUnusedEditorCardStyle,
    renderEditorCardFields,
    setEditorDepthMax,
    setEditorCardText,
    toCardUrl,
    walkEditorContent
} from "../scripts/editor/editor-card.js";
import { runUntrusted, sanitizeEditorWrite } from "../scripts/shared/sanitize.js";
import type { EditorCardOutput, EditorContent } from "@src/types/index.js";

/** markdown as it is - the tests are about the cards, not about marked */
const markdown = (text: string) => `<p>${text}</p>`;

async function render(type: string, data: unknown, prefix?: string) {
    const definition = getEditorCardDefinition(type);
    assert.ok(definition, `the card ${type} is registered`);
    const context = createEditorCardRenderContext(markdown, prefix);
    const output = await definition.render(data, context);
    return { output: (typeof output === "string" ? { html: output } : output) as EditorCardOutput | null, context, definition };
}

describe("escapeCardText", () => {
    it("escapes html", () => {
        assert.equal(escapeCardText(`<script>"x"</script>`), "&lt;script&gt;&quot;x&quot;&lt;/script&gt;");
    });
    it("keeps a value from being a handlebars expression", () => {
        assert.equal(escapeCardText("{{debug this}}"), "&#123;{debug this}}");
        assert.equal(escapeCardText("{{{x}}}"), "&#123;&#123;{x}}}");
        // a single brace is no expression - mermaid needs it as it is
        assert.equal(escapeCardText("A{decision}"), "A{decision}");
    });
    it("takes empty values", () => {
        assert.equal(escapeCardText(null), "");
        assert.equal(escapeCardText(undefined), "");
    });
});

describe("toCardUrl", () => {
    it("allows links that open a page", () => {
        for (const url of ["https://example.com", "http://example.com/a", "/contact", "#top", "mailto:a@b.c", "tel:+49123"]) {
            assert.equal(toCardUrl(url), url);
        }
    });
    it("refuses scripts, data and protocol relative urls", () => {
        for (const url of ["javascript:alert(1)", "JaVaScRiPt:alert(1)", "data:text/html,x", "//evil.example", "vbscript:x", "", "  ", 5, null]) {
            assert.equal(toCardUrl(url), null, String(url));
        }
    });
});

describe("normalizeEditorCardData", () => {
    it("keeps the known fields only, each of its type", () => {
        const definition = getEditorCardDefinition("button")!;
        const data = normalizeEditorCardData(definition, JSON.stringify({
            label: "Go",
            url: "/start",
            variant: "unknown",
            new_tab: "true",
            onclick: "alert(1)"
        }));
        assert.deepEqual(JSON.parse(data!), { label: "Go", url: "/start", new_tab: true });
    });
    it("normalizes the entries of a list", () => {
        const definition = getEditorCardDefinition("faq")!;
        const data = normalizeEditorCardData(definition, {
            item: [{ question: "Q", answer: "A", other: 1 }, "no entry", {}, { question: 5 }],
            structured_data: false
        });
        // the answer was markdown before - it becomes a text card
        assert.deepEqual(JSON.parse(data!), { item: [{ question: "Q", answer: [{ type: "markdown-wysiwyg", data: "A" }] }, {}, { question: "5" }], structured_data: false });
    });
    it("gives null for data that is no object", () => {
        const definition = getEditorCardDefinition("image")!;
        assert.equal(normalizeEditorCardData(definition, "not json"), null);
        assert.equal(normalizeEditorCardData(definition, "[1,2]"), null);
        assert.equal(normalizeEditorCardData(definition, "{}"), null);
    });
    it("keeps the text of a card without fields", () => {
        assert.equal(normalizeEditorCardData(getEditorCardDefinition("markdown")!, "# Title"), "# Title");
    });
});

describe("the cards of hubsome", () => {
    it("escape the values of a callout and take the prefix", async () => {
        const { output } = await render("callout", { variant: "warning", title: "<b>{{x}}</b>", body: "Text" }, "my-");
        assert.match(output!.html!, /class="my-callout my-callout-warning"/);
        assert.match(output!.html!, /&lt;b&gt;&#123;\{x\}\}&lt;\/b&gt;/);
        // the styles are in the stylesheet of the cards, not in the content
        assert.equal(output!.css, undefined);
    });
    it("bring their styles in one stylesheet, with the prefix", () => {
        const { css, version } = getEditorCardStylesheet("my-");
        assert.match(css, /\.my-callout/);
        assert.match(css, /--my-color-info/);
        assert.doesNotMatch(css, /hs-/);
        assert.match(version, /^[0-9a-f]{12}$/);
        assert.notEqual(getEditorCardStylesheet("hs-").version, version);
    });
    it("leave out a card without content", async () => {
        assert.equal((await render("callout", { title: "only a title" })).output, null);
        assert.equal((await render("button", { label: "x", url: "javascript:alert(1)" })).output, null);
        assert.equal((await render("image", { src: "data:image/png;base64,x" })).output, null);
    });
    it("render an image of another url without srcset", async () => {
        const { output } = await render("image", { src: "https://example.com/a.png", alt: "\"x\"", size: "small" });
        assert.match(output!.html!, /<figure class="hs-image hs-image-small"><img src="https:\/\/example.com\/a.png" alt="&quot;x&quot;"/);
        assert.doesNotMatch(output!.html!, /srcset/);
    });
    it("can not end the script of the structured data of a faq", async () => {
        const { output } = await render("faq", { item: [{ question: "</script><script>alert(1)</script>{{x}}", answer: "A" }] });
        const script = output!.html!.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)?.[1];
        assert.ok(script);
        assert.doesNotMatch(script, /<|\{\{/);
        const json = JSON.parse(script);
        assert.equal(json.mainEntity[0].name, "</script><script>alert(1)</script>{{x}}");
    });
    it("leave out the structured data when it is switched off", async () => {
        const { output } = await render("faq", { item: [{ question: "Q", answer: "A" }], structured_data: false });
        assert.doesNotMatch(output!.html!, /ld\+json/);
    });
    it("put no value of a list into its query", async () => {
        const { output } = await render("list", { resource: "post", tag: "news\" filter=\"x", limit: 1000 });
        assert.doesNotMatch(output!.html!, /filter=/);
        assert.match(output!.html!, /limit=50/);
        const tagged = await render("list", { resource: "unknown", tag: "news" });
        assert.match(tagged.output!.html!, /\{\{#foreach post filter="Some\(tag\.slug:news\)"/);
    });
    it("embed an item by its uuid only", async () => {
        assert.equal((await render("embed", { resource: "article", uuid: "\"}}{{debug}}" })).output, null);
        const { output } = await render("embed", { resource: "article", uuid: "0b0e4a3c-8f6b-4d7a-9a1e-1234567890ab" });
        assert.match(output!.html!, /^\{\{#get article "uuid:0b0e4a3c-8f6b-4d7a-9a1e-1234567890ab"\}\}\{\{#> editor-embed-article\}\}/);
    });
});

describe("the texts of a card", () => {
    it("are the fields marked translate", () => {
        const item = { type: "faq", data: JSON.stringify({ item: [{ question: "Q1", answer: "A1" }, { question: "Q2", answer: "A2" }], structured_data: true }) };
        const text = getEditorCardText(item);
        assert.deepEqual(text.map(entry => entry.text), ["Q1", "A1", "Q2", "A2"]);
        const translated = setEditorCardText(item, ["F1", "B1", "F2", "B2"]);
        assert.deepEqual(JSON.parse(translated.data), {
            item: [
                { question: "F1", answer: [{ type: "markdown-wysiwyg", data: "B1" }] },
                { question: "F2", answer: [{ type: "markdown-wysiwyg", data: "B2" }] }
            ],
            structured_data: true
        });
    });
    it("are the whole data of a text card, and none of code", () => {
        assert.deepEqual(getEditorCardText({ type: "markdown", data: "# Hi" }), [{ path: [], text: "# Hi" }]);
        assert.deepEqual(setEditorCardText({ type: "markdown", data: "# Hi" }, ["# Hallo"]), { type: "markdown", data: "# Hallo" });
        assert.deepEqual(getEditorCardText({ type: "js", data: "alert(1)" }), []);
        assert.deepEqual(getEditorCardText({ type: "image", data: JSON.stringify({ src: "/media/a.png", alt: "Alt" }) }), [{ path: ["alt"], text: "Alt" }]);
    });
});

describe("sanitizeEditorWrite", () => {
    const content = (item: EditorContent[]) => item;
    it("refuses code, templates and unknown cards of a writer that is not trusted", () => {
        for (const type of ["js", "css", "embed", "list", "unknown/card"]) {
            assert.throws(() => runUntrusted(() => sanitizeEditorWrite(content([{ type, data: "{}" }]))), (error: unknown) => typeof error === "string", type);
        }
    });
    it("keeps such a writer from writing handlebars expressions", () => {
        const result = runUntrusted(() => sanitizeEditorWrite(content([
            { type: "html", data: "<p onclick=\"x\">{{#fetch url}}</p>" },
            { type: "markdown", data: "{{debug this}}" },
            { type: "markdown-wysiwyg", data: "{{{x}}}" }
        ])));
        assert.equal(result[0]!.data, "<p>&#123;{#fetch url}}</p>");
        assert.equal(result[1]!.data, "&#123;{debug this}}");
        assert.equal(result[2]!.data, "&#123;&#123;{x}}}");
    });
    it("drops the template of a block of such a writer", () => {
        const result = runUntrusted(() => sanitizeEditorWrite(content([{ type: "markdown", data: "x", render_template: "{{debug}}" }])));
        assert.equal("render_template" in result[0]!, false);
    });
    it("keeps what an administrator writes, with the fields of a card normalized", () => {
        const result = sanitizeEditorWrite(content([
            { type: "js", data: "alert(1)" },
            { type: "html", data: "{{title}}" },
            { type: "button", data: JSON.stringify({ label: "Go", url: "/x", evil: 1 }) }
        ]));
        assert.equal(result[0]!.data, "alert(1)");
        assert.equal(result[1]!.data, "{{title}}");
        assert.deepEqual(JSON.parse(result[2]!.data!), { label: "Go", url: "/x" });
    });
});

describe("registerEditorCard", () => {
    afterEach(() => clearEditorCardRegistered());

    const definition = {
        type: "rating",
        kind: "element" as const,
        title: "Rating",
        output: "html" as const,
        field: [{ code: "stars", label: "Stars", type: "number" as const }],
        render: () => "<p>★</p>"
    };

    it("prefixes the type with the code of the extension and takes a card that makes html for every column", () => {
        registerEditorCard("shop", definition);
        assert.ok(getEditorCardDefinition("shop/rating"));
        assert.equal(getEditorCardDefinition("shop/rating")!.extension, "shop");
        assert.ok(editorCardHtml.includes("shop/rating"));
        assert.ok(hasEditorCardRegistered());
    });
    it("leaves a card of an extension to everyone only if it makes html", () => {
        registerEditorCard("shop", { ...definition, type: "html-card" });
        registerEditorCard("shop", { ...definition, type: "template-card", output: "template" });
        assert.equal(getEditorCardDefinition("shop/html-card")!.trusted, false);
        assert.equal(getEditorCardDefinition("shop/template-card")!.trusted, true);
        assert.ok(!editorCardHtml.includes("shop/template-card"));
    });
    it("adds the style of a card to the stylesheet of the cards", () => {
        registerEditorCard("shop", { ...definition, style: ({ className }) => `:where(.${className("rating")}) { color: gold; }` });
        assert.match(getEditorCardStylesheet("x-").css, /\.x-rating/);
        clearEditorCardRegistered();
        assert.doesNotMatch(getEditorCardStylesheet("x-").css, /rating/);
    });
    it("offers a card in a group of its own, or in the one of its kind", () => {
        registerEditorCard("shop", { ...definition, group: "Shop" });
        registerEditorCard("shop", { ...definition, type: "plain" });
        const list = getEditorCardList(term => `t:${term}`);
        const grouped = list.find(item => item.type === "shop/rating")!;
        const plain = list.find(item => item.type === "shop/plain")!;
        assert.equal(grouped.group, "group:Shop");
        assert.equal(grouped.kind_title, "t:Shop");
        assert.equal(plain.group, "element");
        assert.equal(plain.kind_title, "t:Elements");
    });
    it("is cleared on every boot", () => {
        registerEditorCard("shop", definition);
        clearEditorCardRegistered();
        assert.equal(getEditorCardDefinition("shop/rating"), null);
        assert.ok(!editorCardHtml.includes("shop/rating"));
        assert.equal(hasEditorCardRegistered(), false);
    });
    it("refuses invalid definitions", () => {
        assert.throws(() => registerEditorCard("shop", { ...definition, type: "Bad Name" }));
        assert.throws(() => registerEditorCard("shop", { ...definition, field: [] }));
        assert.throws(() => registerEditorCard("shop", { ...definition, group: " " }));
        assert.throws(() => registerEditorCard("shop", { ...definition, field: [{ code: "x", label: "X", type: "select" }] }));
        assert.throws(() => registerEditorCard("shop", { ...definition, field: [{ code: "x", label: "X", type: "list", field: [{ code: "y", label: "Y", type: "list", field: [{ code: "z", label: "Z", type: "text" }] }] }] }));
        registerEditorCard("shop", definition);
        assert.throws(() => registerEditorCard("shop", definition), /registered already/);
    });
});

describe("a field of type lines", () => {
    afterEach(() => clearEditorCardRegistered());

    const definition = {
        type: "offer",
        kind: "element" as const,
        title: "Offer",
        output: "html" as const,
        field: [
            { code: "point", label: "Points", type: "lines" as const, translate: true },
            { code: "plan", label: "Plans", type: "list" as const, field: [{ code: "feature", label: "Features", type: "lines" as const, translate: true }] }
        ],
        render: (data: { point?: string[] }) => `<ul>${(data.point ?? []).map(point => `<li>${point}</li>`).join("")}</ul>`
    };

    it("is stored as its entries, trimmed and without empty ones - text as one entry per line", () => {
        registerEditorCard("shop", definition);
        const card = getEditorCardDefinition("shop/offer")!;
        const data = normalizeEditorCardData(card, { point: [" Visa, Pass ", "", 3, { evil: 1 }], plan: [{ feature: "A\n\n B \r\nC" }] });
        assert.deepEqual(JSON.parse(data!), { point: ["Visa, Pass", "3"], plan: [{ feature: ["A", "B", "C"] }] });
        assert.equal(normalizeEditorCardData(card, { point: [" ", ""] }), null);
    });
    it("is given to render as its entries - also text stored before the field was of this type", async () => {
        registerEditorCard("shop", definition);
        const card = getEditorCardDefinition("shop/offer")!;
        const data = await renderEditorCardFields(card, { point: "One\nTwo", plan: [{ feature: ["X"] }, { feature: "Y\nZ" }] }, async () => "");
        assert.deepEqual(data, { point: ["One", "Two"], plan: [{ feature: ["X"] }, { feature: ["Y", "Z"] }] });
    });
    it("brings each entry to translate, with its path", () => {
        registerEditorCard("shop", definition);
        const item = { type: "shop/offer", data: JSON.stringify({ point: ["One", "Two"], plan: [{ feature: "Old\nText" }] }) };
        assert.deepEqual(getEditorCardText(item), [
            { path: ["point", 0], text: "One" },
            { path: ["point", 1], text: "Two" },
            { path: ["plan", 0, "feature", 0], text: "Old" },
            { path: ["plan", 0, "feature", 1], text: "Text" }
        ]);
        const translated = JSON.parse(setEditorCardText(item, ["Eins", "Zwei", "Alt", "Text"]).data);
        assert.deepEqual(translated, { point: ["Eins", "Zwei"], plan: [{ feature: ["Alt", "Text"] }] });
    });
});

describe("cards within cards", () => {
    afterEach(() => setEditorDepthMax(editorDepthDefault));

    /** a section holding `content` */
    const section = (content: EditorContent[]): EditorContent => ({ type: "section", data: JSON.stringify({ content }) });
    /** sections within sections, `levels` of them, a text in the innermost */
    const nest = (levels: number): EditorContent => (
        levels === 1 ? section([{ type: "markdown", data: "deep" }]) : section([nest(levels - 1)])
    );

    it("keep only the cards their field accepts", () => {
        const data = normalizeEditorCardData(getEditorCardDefinition("callout")!, {
            body: [{ type: "markdown", data: "a" }, { type: "html", data: "<p>b</p>" }, { type: "button", data: "{}" }]
        });
        assert.deepEqual(JSON.parse(data!), { body: [{ type: "markdown", data: "a" }] });
    });
    it("normalize the cards within, and leave out empty ones", () => {
        const data = normalizeEditorCardData(getEditorCardDefinition("columns")!, {
            column: [
                { content: [{ type: "button", data: { label: "Go", url: "/x", evil: 1 } }, { type: "markdown", data: "" }] },
                { content: [] }
            ]
        });
        assert.deepEqual(JSON.parse(data!), { column: [{ content: [{ type: "button", data: JSON.stringify({ label: "Go", url: "/x" }) }] }, {}] });
    });
    it("are cleaned for a writer that is not trusted, on every level", () => {
        const result = runUntrusted(() => sanitizeEditorWrite([section([{ type: "html", data: "<img src=x onerror=alert(1)>{{debug}}" }])]));
        const inner = JSON.parse(result[0]!.data!).content[0];
        assert.doesNotMatch(inner.data, /onerror/);
        assert.match(inner.data, /&#123;\{debug\}\}/);
        const blocks: [string, string][] = [
            ["js", "alert(1)"],
            ["embed", JSON.stringify({ resource: "article", uuid: "0b0e4a3c-8f6b-4d7a-9a1e-1234567890ab" })],
            ["unknown/card", "{}"]
        ];
        for (const [type, data] of blocks) {
            assert.throws(() => runUntrusted(() => sanitizeEditorWrite([section([{ type, data }])])), (error: unknown) => typeof error === "string", type);
        }
    });
    it("are refused deeper than the settings allow", () => {
        assert.doesNotThrow(() => sanitizeEditorWrite([nest(2)]));
        setEditorDepthMax(2);
        assert.throws(() => sanitizeEditorWrite([nest(2)]), /deeper than 2/);
        setEditorDepthMax(1);
        assert.throws(() => sanitizeEditorWrite([nest(1)]), /deeper than 1/);
        // never beyond the limit of the code
        setEditorDepthMax(editorDepthLimit + 5);
        assert.throws(() => sanitizeEditorWrite([nest(editorDepthLimit)]), new RegExp(`deeper than ${editorDepthLimit}`));
    });
    it("are walked with their level", () => {
        const level: number[] = [];
        walkEditorContent([nest(2)], (_item, depth) => level.push(depth));
        assert.deepEqual(level, [1, 2, 3]);
    });
    it("are given to render as their html, an empty field as none", async () => {
        const definition = getEditorCardDefinition("faq")!;
        const data = await renderEditorCardFields(definition, {
            item: [{ question: "Q", answer: [{ type: "markdown", data: "A" }] }, { question: "R" }]
        }, async content => content.map(item => `<p>${item.data}</p>`).join(""));
        assert.deepEqual(data.item, [{ question: "Q", answer: "<p>A</p>" }, { question: "R", answer: "" }]);
    });
    it("bring their texts to translate, with their path", () => {
        const item = section([{ type: "markdown", data: "Hello" }, { type: "button", data: JSON.stringify({ label: "Go", url: "/x" }) }]);
        assert.deepEqual(getEditorCardText(item), [{ path: ["content", 0], text: "Hello" }, { path: ["content", 1, "label"], text: "Go" }]);
        const translated = setEditorCardText(item, ["Hallo", "Los"]);
        const content = JSON.parse(translated.data!).content;
        assert.equal(content[0].data, "Hallo");
        assert.equal(JSON.parse(content[1].data).label, "Los");
    });
    it("render as layout - the columns side by side, the tabs with a script once", async () => {
        const columns = await render("columns", { column: [{ content: "<p>a</p>" }, { content: "" }], layout: "wide-start" }, "my-");
        assert.match(columns.output!.html!, /^<div class="my-columns my-columns-2 my-columns-wide-start my-columns-top"><div class="my-column"><p>a<\/p><\/div><div class="my-column"><\/div><\/div>$/);
        const tabs = await render("tabs", { item: [{ title: "<b>One</b>", content: "<p>1</p>" }, { title: "Two", content: "" }] });
        assert.match(tabs.output!.html!, /role="tab"[^>]*>&lt;b&gt;One&lt;\/b&gt;<\/button>/);
        // a tab without content is left out
        assert.doesNotMatch(tabs.output!.html!, />Two</);
        assert.ok(tabs.output!.js);
        assert.equal((await render("section", { content: "" })).output, null);
    });
});

describe("the stylesheet of the cards on a page", () => {
    const link = `<link rel="stylesheet" href="/@hubsome/assets/styles/editor-cards.css?v=1" data-core-type="editor-card">`;
    const page = (body: string) => `<html><head><meta charset="utf-8">\r\n${link}\r\n<title>x</title></head><body>${body}</body></html>`;

    it("leaves the link out of a page without a card", () => {
        const html = removeUnusedEditorCardStyle(page("<p>text</p>"));
        assert.doesNotMatch(html, /editor-card/);
        assert.match(html, /<meta charset="utf-8">\r\n<title>x<\/title>/);
    });

    it("keeps the link on a page with a card", async () => {
        const callout = await render("callout", { variant: "info", body: "text" });
        const html = page(callout.output!.html!);
        assert.equal(removeUnusedEditorCardStyle(html), html);
    });

    it("changes no markup without the link", () => {
        assert.equal(removeUnusedEditorCardStyle("<p>text</p>"), "<p>text</p>");
    });
});
