/**
 * the cards for the content of a website: hero, table of contents, quote, gallery, video, downloads, members only,
 * buy button, pricing table and sign-in form. run with `npm test` after a build (`node --test` on the compiled files)
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import Handlebars from "handlebars";

import {
    createEditorCardRenderContext,
    createEditorTerm,
    editorCardHtml,
    fillEditorToc,
    getEditorCardDefinition,
    getEditorCardStylesheet,
    getEditorCardText,
    normalizeEditorCardData,
    parseVideoUrl,
    stripEditorRestricted
} from "../scripts/editor/editor-card.js";
import { runUntrusted, sanitizeEditorWrite } from "../scripts/shared/sanitize.js";
import type { EditorCardOutput } from "@src/types/index.js";

const markdown = (text: string) => `<p>${text}</p>`;
const uuid = "0f8fad5b-d9cb-469f-a165-70867728950e";
const uuidOther = "7c9e6679-7425-40de-944b-e07fc1f90ae7";

async function render(type: string, data: unknown, prefix?: string): Promise<EditorCardOutput | null> {
    const definition = getEditorCardDefinition(type);
    assert.ok(definition, `the card ${type} is registered`);
    const output = await definition.render(data, createEditorCardRenderContext(markdown, prefix));
    return (typeof output === "string" ? { html: output } : output) as EditorCardOutput | null;
}

async function html(type: string, data: unknown, prefix?: string): Promise<string> {
    const output = await render(type, data, prefix);
    assert.ok(output?.html, `the card ${type} renders html`);
    return output.html;
}

/** the output of a template card is a valid handlebars template */
function assertTemplate(template: string): void {
    assert.doesNotThrow(() => Handlebars.parse(template), template);
}

describe("the cards of the content", () => {
    it("are offered where they may be: the html cards everywhere, the template cards in the content only", () => {
        for (const type of ["hero", "toc", "quote", "gallery", "video"]) {
            assert.ok(editorCardHtml.includes(type), type);
            assert.equal(getEditorCardDefinition(type)?.output, "html", type);
        }
        for (const type of ["download", "restricted", "buy", "pricing", "signin"]) {
            assert.ok(!editorCardHtml.includes(type), type);
            assert.equal(getEditorCardDefinition(type)?.output, "template", type);
            assert.equal(getEditorCardDefinition(type)?.trusted, true, type);
        }
    });

    it("refuses the template cards to a writer that is not trusted, and takes the html cards", () => {
        for (const type of ["download", "restricted", "buy", "pricing", "signin"]) {
            assert.throws(
                () => runUntrusted(() => sanitizeEditorWrite([{ type, data: JSON.stringify({ title: "x", uuid }) }])),
                (error: unknown) => typeof error === "string",
                type
            );
        }
        const result = runUntrusted(() => sanitizeEditorWrite([
            { type: "hero", data: JSON.stringify({ title: "Hello", evil: 1 }) },
            { type: "quote", data: JSON.stringify({ quote: "Q" }) }
        ]));
        assert.deepEqual(JSON.parse(result[0]!.data!), { title: "Hello" });
        assert.equal(result.length, 2);
    });

    it("bring their styles, with the prefix of the settings", () => {
        const { css } = getEditorCardStylesheet("x-");
        for (const name of ["hero", "toc", "quote", "gallery", "video", "download", "restricted-fallback", "buy", "pricing", "signin", "lightbox"]) {
            assert.ok(css.includes(`.x-${name}`), name);
        }
        assert.ok(!css.includes(".hs-"));
    });

    it("translate the texts for people", () => {
        const text = getEditorCardText({ type: "hero", data: JSON.stringify({ title: "T", text: "Body", button_label: "Go", button_url: "/x", eyebrow: "E" }) });
        assert.deepEqual(text.map(item => item.text).sort(), ["Body", "E", "Go", "T"]);
        const plan = getEditorCardText({ type: "pricing", data: JSON.stringify({ plan: [{ uuid, feature: "A\nB", badge: "Top" }] }) });
        assert.deepEqual(plan.map(item => item.text).sort(), ["A\nB", "Top"]);
    });
});

describe("hero", () => {
    it("renders the heading, the text and the buttons - escaped, with a level of choice", async () => {
        const result = await html("hero", {
            eyebrow: "New",
            title: "Hello {{world}}",
            text: "Some **text**",
            level: "h1",
            button_label: "Start",
            button_url: "/start",
            secondary_label: "Bad",
            secondary_url: "javascript:alert(1)"
        });
        assert.ok(result.includes(`<h1 class="hs-hero-title">Hello &#123;{world}}</h1>`));
        assert.ok(result.includes(`<div class="hs-hero-text"><p>Some **text**</p></div>`));
        assert.ok(result.includes(`href="/start"`));
        assert.ok(!result.includes("javascript:"));
        assert.ok(!result.includes("Bad"));
        assert.ok(result.includes("hs-hero-side"));
    });

    it("leaves out a hero without a heading, and takes h2 for an unknown level", async () => {
        assert.equal(await render("hero", { text: "x" }), null);
        assert.ok((await html("hero", { title: "T", level: "h6" })).includes("<h2"));
    });

    it("shows the background image without alternative text - it is decoration", async () => {
        const result = await html("hero", { title: "T", image: "https://example.com/a.jpg", alt: "A", layout: "background" });
        assert.ok(result.includes(`alt=""`));
        assert.ok(result.includes("hs-hero-has-media"));
    });
});

describe("quote", () => {
    it("renders the quote with the person and its source", async () => {
        const result = await html("quote", { quote: "Great {{x}}", name: "Ada", role: "CTO", url: "https://example.com", image: "/media/a.png" });
        assert.ok(result.includes(`<blockquote cite="https://example.com"><p>Great &#123;{x}}</p></blockquote>`));
        assert.ok(result.includes(`<span class="hs-quote-name">Ada</span>`));
        assert.ok(result.includes(`<img class="hs-quote-image" src="/media/a.png"`));
    });

    it("leaves out an empty quote and a caption without a person", async () => {
        assert.equal(await render("quote", { name: "Ada" }), null);
        assert.ok(!(await html("quote", { quote: "Q" })).includes("figcaption"));
    });
});

describe("gallery", () => {
    it("renders the images with links for the lightbox and its script once", async () => {
        const definition = getEditorCardDefinition("gallery")!;
        const context = createEditorCardRenderContext(markdown);
        const data = { image: [{ src: "https://example.com/a.png", alt: "A", caption: "C" }, { src: "javascript:x" }, { alt: "no image" }], columns: "4" };
        const first = await definition.render(data, context) as EditorCardOutput;
        const second = await definition.render(data, context) as EditorCardOutput;
        assert.equal((first.html!.match(/<figure/g) ?? []).length, 1);
        assert.ok(first.html!.includes(`<a href="https://example.com/a.png" data-lightbox data-caption="C">`));
        assert.ok(first.html!.includes("hs-gallery-columns-4"));
        assert.ok(first.js?.includes("hs-lightbox"));
        assert.equal(second.js, null);
    });

    it("renders no link and no script without the lightbox, and nothing without images", async () => {
        const output = await render("gallery", { image: [{ src: "https://example.com/a.png" }], lightbox: false, layout: "row" });
        assert.ok(!output!.html!.includes("data-lightbox"));
        assert.ok(output!.html!.includes("hs-gallery-row"));
        assert.ok(!output!.js);
        assert.equal(await render("gallery", { image: [] }), null);
    });

    it("writes its script with the prefix of its classes", async () => {
        const output = await render("gallery", { image: [{ src: "https://example.com/a.png" }] }, "x-");
        assert.ok(output!.js!.includes(`"x-lightbox"`));
        assert.ok(output!.js!.includes("a[data-lightbox]"));
    });
});

describe("video", () => {
    it("knows the addresses of youtube, vimeo and video files", () => {
        assert.deepEqual(parseVideoUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=1"), { provider: "youtube", embed: "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1&rel=0", label: "YouTube" });
        assert.equal((parseVideoUrl("https://youtu.be/dQw4w9WgXcQ") as { embed: string }).embed, "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1&rel=0");
        assert.equal((parseVideoUrl("https://youtube.com/shorts/dQw4w9WgXcQ") as { embed: string }).embed, "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1&rel=0");
        assert.equal((parseVideoUrl("https://vimeo.com/123456789") as { embed: string }).embed, "https://player.vimeo.com/video/123456789?autoplay=1&dnt=1");
        assert.equal((parseVideoUrl("https://vimeo.com/123456789/abcdef1234") as { embed: string }).embed, "https://player.vimeo.com/video/123456789?autoplay=1&dnt=1&h=abcdef1234");
        assert.deepEqual(parseVideoUrl("/media/clip.mp4"), { provider: "file" });
        assert.equal(parseVideoUrl("https://example.com/page"), null);
        assert.equal(parseVideoUrl("https://www.youtube.com/watch?v=<script>"), null);
    });

    it("renders a link to the video that loads the player only on a click - no iframe before", async () => {
        const output = await render("video", { url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ", title: "Demo", note: "From YouTube" });
        assert.ok(!output!.html!.includes("<iframe"));
        assert.ok(output!.html!.includes(`href="https://www.youtube.com/watch?v=dQw4w9WgXcQ"`));
        assert.ok(output!.html!.includes(`data-video="https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1&amp;rel=0"`));
        assert.ok(output!.html!.includes(`<p class="hs-video-note">From YouTube</p>`));
        assert.ok(output!.js?.includes("iframe"));
    });

    it("renders a video file as a video element and leaves out an address it does not know", async () => {
        const result = await html("video", { url: "/media/clip.webm", poster: "/media/p.png" });
        assert.ok(result.includes(`<video src="/media/clip.webm" controls`));
        assert.ok(result.includes(`poster="/media/p.png"`));
        assert.equal(await render("video", { url: "https://example.com" }), null);
        assert.equal(await render("video", { url: "javascript:alert(1)" }), null);
    });
});

describe("downloads", () => {
    it("lists the files the visitor may read, with their name, type and size", async () => {
        const result = await html("download", { file: [{ uuid }, { uuid: uuidOther, label: "Price {{list}}" }, { uuid: "x\" onclick" }] });
        assertTemplate(result);
        assert.ok(result.includes(`{{#get file "uuid:${uuid}"}}`));
        assert.ok(result.includes(`href="/download/{{uuid}}"`));
        assert.ok(result.includes("Price &#123;{list}}"));
        assert.ok(!result.includes("onclick"));
        assert.equal((result.match(/\{\{#get file/g) ?? []).length, 2);
    });

    it("leaves out a card without files", async () => {
        assert.equal(await render("download", { file: [{ uuid: "nope" }] }), null);
    });
});

describe("members only", () => {
    it("shows its content to signed in members, the fallback and a way to sign in to everyone else", async () => {
        const result = await html("restricted", { content: "<p>Secret</p>", fallback: "<p>Teaser</p>" });
        assertTemplate(result);
        assert.ok(result.startsWith(`<div class="hs-restricted">{{#if @root.session.signin.frontend}}`));
        assert.ok(result.includes("{{else}}"));
        assert.ok(result.includes("<p>Teaser</p>"));
        assert.ok(result.includes(`{{#get "page" "slug:signin"}}`));
    });

    it("checks a policy, and lets nobody in without one", async () => {
        const policy = await html("restricted", { audience: "policy", policy: uuid, content: "<p>S</p>" });
        assertTemplate(policy);
        assert.ok(policy.includes(`{{#if (access "policy:${uuid}")}}`));
        const none = await html("restricted", { audience: "policy", content: "<p>S</p>", signin: false });
        assert.ok(none.includes("{{#if false}}"));
        assert.ok(!none.includes("{{else}}"));
    });

    it("shows content to visitors who are not signed in, without a button to sign in", async () => {
        const result = await html("restricted", { audience: "guest", content: "<p>Join</p>", fallback: "<p>Welcome back</p>" });
        assertTemplate(result);
        assert.ok(result.includes("{{#unless @root.session.signin.frontend}}"));
        assert.ok(!result.includes("slug:signin"));
    });

    it("keeps its content out of the search of the website, nested cards included", async () => {
        const inner = await html("restricted", { content: "<p>Inner</p>" });
        const outer = await html("restricted", { content: `<p>Outer</p>${inner}<p>Still outer</p>`, fallback: "<p>Teaser</p>" });
        const stripped = stripEditorRestricted(`<p>Before</p>${outer}<p>After</p>`);
        assert.ok(stripped.includes("Before") && stripped.includes("After") && stripped.includes("Teaser"));
        assert.ok(!stripped.includes("Outer") && !stripped.includes("Inner") && !stripped.includes("Still outer"));
        assert.equal(stripEditorRestricted("<p>plain</p>"), "<p>plain</p>");
    });

    it("leaves out a card without content", async () => {
        assert.equal(await render("restricted", { fallback: "<p>x</p>" }), null);
    });
});

describe("buy button", () => {
    it("renders the article with its gross price and the listener of the cart", async () => {
        const result = await html("buy", { uuid, label: "Buy {{now}}", cart_url: "/cart" });
        assertTemplate(result);
        assert.ok(result.includes(`{{#get article "uuid:${uuid}"}}`));
        assert.ok(result.includes(`{{on "click" "@hubsome/cart/add-article" option-uuid="${uuid}"}}`));
        assert.ok(result.includes("Buy &#123;{now}}"));
        assert.ok(result.includes(`(calculate price_sales "*" "(" 1 "+"`));
        assert.ok(result.includes(`href="/cart"`));
        assert.ok(result.includes(`{{#has @root.cart_error.article_uuid "===" "${uuid}"}}`));
    });

    it("leaves out the name and the price on request, and a card without an article", async () => {
        const result = await html("buy", { uuid, name: false, price: false });
        assert.ok(!result.includes("hs-buy-name") && !result.includes("hs-buy-price"));
        assert.ok(result.includes(`{{localize "Add to cart"}}`));
        assert.equal(await render("buy", { uuid: "x" }), null);
    });
});

describe("pricing table", () => {
    it("renders the plans with their price, what they include and their button", async () => {
        const result = await html("pricing", {
            plan: [
                { uuid, badge: "Popular", feature: "- One\n- Two", label: "Get \"it\" {{now}}", action: "subscribe" },
                { uuid: uuidOther, action: "cart" },
                { uuid, action: "link", url: "/contact", label: "Talk to us" },
                { uuid: "x" }
            ],
            period: "year"
        });
        assertTemplate(result);
        assert.equal((result.match(/hs-pricing-plan/g) ?? []).length, 3);
        assert.ok(result.includes(`<div class="hs-pricing-feature"><p>- One\n- Two</p></div>`));
        assert.ok(result.includes(`{{stripe "button_subscription" article_uuid="${uuid}" text="Get it now"`));
        assert.ok(result.includes(`option-uuid="${uuidOther}"`));
        assert.ok(result.includes(`href="/contact"`));
        assert.ok(result.includes(`{{localize "per year"}}`));
        assert.ok(result.includes("hs-pricing-highlight"));
        assert.ok(result.includes("hs-pricing-3"));
    });

    it("leaves out the period of a one-off price and a table without plans", async () => {
        assert.ok(!(await html("pricing", { plan: [{ uuid, action: "cart" }], period: "none" })).includes("hs-pricing-period"));
        assert.equal(await render("pricing", { plan: [] }), null);
    });
});

describe("sign-in form", () => {
    it("asks for the email address and sends the link", async () => {
        const result = await html("signin", { title: "Members", text: "Sign in {{here}}" });
        assert.ok(result.includes(`<div class="hs-signin-text"><p>Sign in &#123;{here}}</p></div>`));
        assertTemplate(result);
        assert.ok(result.includes(`{{on "submit" "@hubsome/signin/request" option-method="email" target="input[name]"}}`));
        assert.ok(result.includes(`name="email"`));
        assert.ok(!result.includes(`name="password"`));
        assert.ok(result.includes("{{else if @root.signin_success}}"));
    });

    it("asks for the password and the second factor with the method password", async () => {
        const result = await html("signin", { method: "password", label: "Go" });
        assertTemplate(result);
        assert.ok(result.includes(`option-method="password"`));
        assert.ok(result.includes(`name="password"`));
        assert.ok(result.includes(`"@hubsome/signin/two-factor"`));
        assert.ok(result.includes(">Go</button>"));
    });

    it("stores only the values of its fields", () => {
        const data = normalizeEditorCardData(getEditorCardDefinition("signin")!, { method: "magic", title: "T", x: 1 });
        assert.deepEqual(JSON.parse(data!), { title: "T" });
    });
});

describe("table of contents", () => {
    const toc = async (data: unknown) => html("toc", data);

    it("lists the headings of the content and gives them ids", async () => {
        const content = [
            await toc({ title: "Contents" }),
            "<h2>Über uns</h2><p>x</p><h3>Team &amp; Ideen</h3><h4>Deep</h4><h2 id=\"own\">Kept</h2><h2>Über uns</h2>"
        ].join("\n");
        const result = fillEditorToc(content);
        assert.ok(result.includes(`<h2 id="uber-uns">Über uns</h2>`));
        assert.ok(result.includes(`<h2 id="uber-uns-2">Über uns</h2>`));
        assert.ok(result.includes(`<h3 id="team-ideen">`));
        assert.ok(result.includes(`<a href="#own">Kept</a>`));
        assert.ok(result.includes(`<a href="#team-ideen">Team &amp; Ideen</a>`));
        assert.ok(!result.includes(`href="#deep"`));
        assert.ok(result.includes("<strong>Contents</strong>"));
        assert.ok(!result.includes("data-hs-toc") && !result.includes("<!--hs-toc-->"));
    });

    it("lists the levels it is set to", async () => {
        const result = fillEditorToc(`${await toc({ depth: "2" })}<h2>A</h2><h3>B</h3>`);
        assert.ok(result.includes(`href="#a"`) && !result.includes(`href="#b"`));
    });

    it("leaves out the headings of templates and of the content for members only", async () => {
        const restricted = await html("restricted", { content: "<h2>Secret</h2>" });
        const result = fillEditorToc(`${await toc({})}<h2>Open</h2><h3>{{name}}</h3>${restricted}`);
        assert.ok(result.includes(`href="#open"`));
        assert.ok(!result.includes(`href="#secret"`));
        assert.ok(!result.includes(">{{name}}</a>"));
    });

    it("is left out without headings, and the html without a table stays as it is", async () => {
        assert.equal(fillEditorToc(`${await toc({})}<p>none</p>`), "<p>none</p>");
        assert.equal(fillEditorToc("<h2>A</h2>"), "<h2>A</h2>");
    });
});

describe("the texts of the cards for the visitor", () => {
    const german: Record<string, string> = { "Add to cart": "In den Warenkorb" };
    const translate = (text: string, locale: string) => (locale === "de" ? german[text] ?? text : text);

    it("are written in the default language of the website, with the languages hubsome knows them in", () => {
        assert.equal(createEditorTerm("de", translate)("Add to cart"), `{{localize "In den Warenkorb" locale-en="Add to cart"}}`);
        assert.equal(createEditorTerm("en", translate)("Add to cart"), `{{localize "Add to cart" locale-de="In den Warenkorb"}}`);
        assert.equal(createEditorTerm("fr", translate)("Add to cart", true), `(localize "Add to cart" locale-en="Add to cart" locale-de="In den Warenkorb")`);
    });

    it("leave a language hubsome has no text in to the dictionary of the website", () => {
        assert.equal(createEditorTerm("en", translate)("Sold out"), `{{localize "Sold out"}}`);
    });

    it("reach the template cards", async () => {
        const definition = getEditorCardDefinition("buy")!;
        const context = createEditorCardRenderContext(markdown, "hs-", createEditorTerm("de", translate));
        const output = await definition.render({ uuid }, context) as string;
        assertTemplate(output);
        assert.ok(output.includes(`{{localize "In den Warenkorb" locale-en="Add to cart"}}`));
    });
});
