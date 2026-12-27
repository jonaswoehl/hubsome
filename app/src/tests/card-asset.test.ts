/**
 * the styles and scripts of the cards of the editor (editor/card-asset): a page gets the ones of the cards it shows, once
 * for each type - of the cards of hubsome and of extensions alike.
 * run with `npm test` after a build (`node --test` on the compiled files)
 */
import { afterEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import { setTimeout as pause } from "node:timers/promises";

// the conversion only loads after the core (circular imports)
import "../scripts/core/index.js";
import { Engine, extension } from "../scripts/core/engine/index.js";
import { extendEditorColumns, extendEditorFields, toEditorHtml, toEditorOutput } from "../scripts/editor/editor.js";
import { compileEditorContent, compileSiteContent } from "../scripts/shared/convert.js";
import { editorCardScriptPlace, editorCardStylePlace, toEditorCardDocument, withEditorCardAsset, withEditorCardAssetPart, withoutEditorCardAssetData, withoutEditorCardMark, withoutEditorCardMarkData } from "../scripts/editor/card-asset.js";
import { clearEditorCardRegistered, getEditorCardDefinitionAll, registerEditorCard, setEditorCardStyle, setEditorClassPrefix } from "../scripts/editor/editor-card.js";
import { cardStyle } from "../scripts/editor/card-style.js";
import type { EditorContent } from "@src/types/index.js";

const card = (type: string, data: unknown): EditorContent => ({ type, data: typeof data === "string" ? data : JSON.stringify(data) }) as EditorContent;
const callout = card("callout", { variant: "info", body: "text" });
const tabs = card("tabs", { item: [{ title: "One", content: [callout] }] });
const rating = {
    type: "rating",
    kind: "element" as const,
    title: "Rating",
    output: "html" as const,
    field: [{ code: "stars", label: "Stars", type: "number" as const }],
    render: () => "<p>★</p>"
};

async function compile(...content: EditorContent[]): Promise<string> {
    return (await compileEditorContent(content)).html ?? "";
}

/**
 * a page with some html, as the head and the footer of hubsome leave it
 */
function page(html: string): string {
    return withEditorCardAsset(`<html><head>${editorCardStylePlace}\r\n<style data-core-type="inject"></style></head><body>${html}${editorCardScriptPlace}</body></html>`);
}

function names(html: string, tag: "style" | "script"): string[] {
    return Array.from(html.matchAll(new RegExp(`<${tag}[^>]* data-core-type="card" data-card="([^"]+)">`, "g")), match => match[1]!);
}

afterEach(() => {
    clearEditorCardRegistered();
    setEditorClassPrefix("hs-");
    setEditorCardStyle({ setting: "theme", theme: true });
});

describe("the styles and scripts of the cards of a page", () => {
    it("are those of the cards it shows, once for each type - also of a card within another one", async () => {
        const html = page(await compile(tabs, callout, tabs));
        assert.deepEqual(names(html, "style"), ["tabs", "callout"]);
        assert.deepEqual(names(html, "script"), ["tabs"]);
        assert.ok(html.indexOf('data-card="callout"') < html.indexOf('data-core-type="inject"'));
        assert.ok(html.indexOf('type="module" data-core-type="card"') > html.indexOf('class="hs-callout'));
        assert.doesNotMatch(html, /<!--/);
    });
    it("are none on a page without a card, or with text only", async () => {
        const html = page(await compile(card("markdown", "text")));
        assert.doesNotMatch(html, /data-card|<!--/);
        assert.match(html, /<head><style data-core-type="inject">/);
    });
    it("take the prefix of the settings", async () => {
        setEditorClassPrefix("my-");
        const html = page(await compile(callout));
        assert.match(html, /\.my-callout/);
        assert.match(html, /--my-color-info/);
        assert.doesNotMatch(html, /hs-/);
    });
    it("leave out the styles where the theme styles the cards, not the scripts", async () => {
        const content = await compile(tabs);
        for (const [setting, theme, active] of [["theme", false, false], ["theme", true, true], ["on", false, true], ["off", true, false]] as const) {
            setEditorCardStyle({ setting, theme });
            assert.equal(names(page(content), "style").length > 0, active, `${setting} ${theme}`);
            assert.deepEqual(names(page(content), "script"), ["tabs"]);
        }
    });
    it("come for a card of an extension as for one of hubsome, with those of the cards it includes before", async () => {
        registerEditorCard("shop", { ...rating, style: ({ className }) => `.${className("rating")} { color: gold; }`, script: "const answer = 1; window.rating = answer;", include: ["button", "shop/unknown"] });
        const html = page(await compile(card("shop/rating", { stars: 1 }), card("shop/rating", { stars: 2 })));
        assert.deepEqual(names(html, "style"), ["button", "shop/rating"]);
        assert.deepEqual(names(html, "script"), ["shop/rating"]);
        assert.match(html, /\.hs-rating\{color:gold\}/);
    });
    it("follow a card that is registered anew", async () => {
        registerEditorCard("shop", { ...rating, style: ".a { color: red; }" });
        const content = await compile(card("shop/rating", { stars: 1 }));
        assert.match(page(content), /\.a\{color:red\}/);
        clearEditorCardRegistered();
        assert.deepEqual(names(page(content), "style"), []);
        registerEditorCard("shop", { ...rating, style: ".b { color: red; }" });
        assert.match(page(content), /\.b\{color:red\}/);
    });
    it("can not end their element, and one that fails leaves out its own", async () => {
        registerEditorCard("shop", { ...rating, style: () => { throw new Error("no"); }, script: 'window.x = "</script><b>$&";' });
        const content = await compile(callout, card("shop/rating", { stars: 1 }));
        for (const html of [page(content), (await pause(200), page(content))]) {
            assert.deepEqual(names(html, "style"), ["callout"]);
            assert.equal(html.split("</script>").length, 2);
            assert.ok(html.includes("$&"));
        }
    });
    it("leave out the script where no card of the type needs it", async () => {
        const image = [{ src: "https://example.com/a.png" }];
        const plain = card("gallery", { image, lightbox: false });
        assert.deepEqual(names(page(await compile(plain)), "script"), []);
        assert.deepEqual(names(page(await compile(plain)), "style"), ["gallery"]);
        setEditorClassPrefix("x-");
        const html = page(await compile(plain, card("gallery", { image }), plain));
        assert.deepEqual(names(html, "script"), ["gallery"]);
        assert.match(html, /"x-lightbox"/);
    });
    it("come in front of an async block", async () => {
        const html = withEditorCardAssetPart(await compile(tabs));
        assert.match(html, /^<style data-core-type="card" data-card="tabs">.*<script type="module" data-core-type="card" data-card="tabs">.*<div class="hs-tabs">/s);
        assert.equal(withEditorCardAssetPart("<p>text</p>"), "<p>text</p>");
    });
    it("leave no mark in what is no page", async () => {
        assert.doesNotMatch((await compileEditorContent([callout], { asset: false })).html!, /<!--|\{\{!--/);
    });
});

describe("the marks of the cards", () => {
    const engine = new Engine({ extension });
    const place = `${editorCardStylePlace}${editorCardScriptPlace}`;

    it("are comments of handlebars in a template, which no output holds", async () => {
        const html = await compile(tabs);
        assert.match(html, /^\{\{!-- hubsome:editor-card-asset tabs --\}\}<div/);
        assert.doesNotMatch(html, /<!--/);
        const rendered = await engine.renderString(html, {});
        assert.match(rendered, /^<div class="hs-tabs">/);
        assert.doesNotMatch(rendered, /hubsome|<!--/);
    });
    it("count in a page where the card is rendered only", async () => {
        const template = `{{#if show}}${await compile(tabs)}{{/if}}{{#> own}}{{/own}}${place}`;
        engine.registerPartial("own", await compile(card("gallery", { image: [{ src: "https://example.com/a.png" }], lightbox: false })));
        for (const [show, style, script] of [[false, ["gallery"], []], [true, ["callout", "tabs", "gallery"], ["tabs"]]] as const) {
            const html = withEditorCardAsset(await engine.renderString(template, { show }, { document: true }));
            assert.deepEqual(names(html, "style").sort(), [...style].sort());
            assert.deepEqual(names(html, "script"), script);
            assert.doesNotMatch(html, /<!--|hubsome:editor-card-asset/);
        }
    });
    it("are of html in a description, as a template puts it in as it is - and leave every page", async () => {
        const description = await toEditorHtml([callout]);
        assert.match(description!, /^<!-- hubsome:editor-card-asset callout -->/);
        const page = await engine.renderString(`{{{description}}}${place}`, { description }, { document: true });
        assert.deepEqual(names(withEditorCardAsset(page), "style"), ["callout"]);
        assert.doesNotMatch(await engine.renderString("{{{description}}}", { description }, { document: true }), /<!--/);
    });
});

describe("the css and js beside the html", () => {
    const css = card("css", "p { color: red; }");
    const js = card("js", "own();");
    /** a card whose css and js depend on its data */
    const registerRating = () => registerEditorCard("shop", {
        ...rating,
        style: ".rating { color: gold; }",
        script: "window.rating = true;",
        render: data => ({ html: "<p>★</p>", css: `.stars-${(data as { stars: number }).stars} { width: 1em; }`, js: `window.stars = "</script>${(data as { stars: number }).stars}";` })
    });
    const names = (html: string) => Array.from(html.matchAll(/<(style|script)[^>]* data-content="([^"]+)"/g), match => `${match[1]} ${match[2]}`);

    it("of a page are complete: those of its cards, once for each type, and after them its own", async () => {
        const item = await compileSiteContent([tabs, tabs, css, js]);
        assert.equal(item.css!.match(/hs-callout\)?\{/g)?.length, (await compileSiteContent([tabs])).css!.match(/hs-callout\)?\{/g)?.length);
        assert.ok(item.css!.includes("hs-callout") && item.css!.endsWith("\np { color: red; }"));
        assert.ok(item.css_minified!.endsWith("\np{color:red}"));
        assert.match(item.js!, /^\{\n[\s\S]*hs-tabs[\s\S]*\n\}\nown\(\);$/);
        assert.match(item.js_minified!, /hs-tabs[\s\S]*own\(\);$/);
        new Function(item.js!);
        // the website adds those of the cards by what a page shows
        assert.deepEqual(item._inject, { css: "p { color: red; }", js: "own();", css_minified: "p{color:red}", js_minified: "own();" });
    });
    it("are none without a card that needs any, and have no minified js where its own can not be", async () => {
        const plain = await compileSiteContent([card("html", "<p>text</p>")]);
        assert.deepEqual([plain.css, plain.js, plain.css_minified, plain.js_minified], [null, null, null, null]);
        const broken = await compileSiteContent([tabs, card("js", "const = ;")]);
        assert.equal(broken.js_minified, null);
        assert.ok(broken.js!.endsWith("const = ;"));
    });
    it("leave the styles out where the settings do", async () => {
        setEditorCardStyle({ setting: "off" });
        assert.equal((await compileSiteContent([tabs])).css, null);
        assert.match((await toEditorOutput([tabs])).js!, /hs-tabs/);
    });
    it("keep the names of the scripts of two cards apart", async () => {
        registerEditorCard("shop", { ...rating, script: "const answer = 1; window.a = answer;" });
        registerEditorCard("shop", { ...rating, type: "score", script: "const answer = 2; window.b = answer;" });
        const { js } = await compileSiteContent([card("shop/rating", { stars: 1 }), card("shop/score", { stars: 1 })]);
        new Function(js!);
        assert.equal(js!.match(/window\.[ab]/g)?.length, 2);
    });
    it("of a description are its own properties, those of the types of cards first", async () => {
        registerRating();
        const item: Record<string, any> = { description: [card("shop/rating", { stars: 4 })], note: null };
        await extendEditorFields(item, [{ code: "description", type: "editor" }, { code: "note", type: "editor" }, { code: "title", type: "text" }]);
        assert.deepEqual(Object.keys(item), ["description", "note", "description_html", "description_css", "description_js", "note_html", "note_css", "note_js"]);
        assert.match(item.description_css, /^\.rating\{color:gold\}\n\.stars-4/);
        assert.match(item.description_js, /window\.rating[\s\S]*window\.stars/);
        assert.equal(withoutEditorCardMark(item.description_html), "<p>★</p>");
        assert.deepEqual([item.note_html, item.note_css, item.note_js], [null, null, null]);
    });
    it("leave a field with the name of one of them as it is", async () => {
        const item: Record<string, any> = { description: [tabs], description_css: "mine" };
        await extendEditorFields(item, [{ code: "description", type: "editor" }, { code: "description_css", type: "text" }]);
        assert.equal(item.description_css, "mine");
        assert.match(item.description_js, /hs-tabs/);
        const row: Record<string, any> = { description: [tabs], description_js: "mine" };
        await extendEditorColumns(row, { description: { editor: { card: ["tabs"] } } } as never);
        assert.equal(row.description_js, "mine");
        assert.match(row.description_css, /hs-callout/);
    });
    it("come to a page by the html alone, each once - after the ones of the types, before those of the page", async () => {
        registerRating();
        const four = await toEditorHtml([card("shop/rating", { stars: 4 })]);
        const five = await toEditorHtml([card("shop/rating", { stars: 5 })]);
        const html = page(`${four}${five}${four}`);
        assert.equal(names(html).length, 4);
        assert.equal(new Set(names(html).map(item => item.split(" ")[1])).size, 2);
        assert.ok(html.indexOf('data-card="shop/rating"') < html.indexOf(".stars-4"));
        assert.ok(html.indexOf(".stars-5") < html.indexOf('data-core-type="inject"'));
        // nothing in it ends the element
        assert.equal(html.split("</script>").length, 4);
        assert.doesNotMatch(html, /<!--/);
        assert.match(withEditorCardAssetPart(four!), /^<style data-core-type="card"[\s\S]*<style data-core-type="content"[\s\S]*<p>★<\/p>$/);
        assert.equal(names(page("<p>★</p>")).length, 0);
    });
    it("bring no script by a mark that only looks like one", async () => {
        registerRating();
        const html = (await toEditorHtml([card("shop/rating", { stars: 4 })]))!;
        const value = Buffer.from(JSON.stringify({ css: null, js: "evil()" })).toString("base64url");
        for (const forged of [`<!-- hubsome:editor-content-asset x.${value} -->`, html.replace(/\.[\w-]+ -->/, `.${value} -->`), "<!-- hubsome:editor-content-asset x.bm8 -->"]) {
            const result = page(forged);
            assert.doesNotMatch(result, /evil|data-content|<!--/);
        }
    });
    it("are in the place of the description in a mail - its css only", async () => {
        registerRating();
        const html = toEditorCardDocument(`<h1>Mail</h1>${await toEditorHtml([card("shop/rating", { stars: 4 })])}`);
        assert.equal(html, "<h1>Mail</h1><style>.stars-4 { width: 1em; }</style><p>★</p>");
    });
});

describe("what leaves hubsome", () => {
    it("has no marks, and nothing only the website needs - the data itself stays", async () => {
        registerEditorCard("shop", { ...rating, render: () => ({ html: "<p>★</p>", css: ".a {}" }) });
        const item = { uuid: "1", created_at: new Date(0), ...(await compileSiteContent([tabs])), tag: [{ description_html: await toEditorHtml([card("shop/rating", { stars: 1 }), tabs]) }] };
        const before = structuredClone(item);
        const result = withoutEditorCardMarkData([item])[0]!;
        assert.deepEqual(item, before);
        assert.equal(Object.keys(result).includes("_inject"), false);
        assert.doesNotMatch(JSON.stringify(result), /hubsome[-:]editor|<!--|\{\{!/);
        assert.match(result.tag[0]!.description_html!, /^<p>★<\/p>\n<div class="hs-tabs">/);
        assert.equal(result.css, item.css);
        assert.equal(result.created_at, item.created_at);
    });
    it("is the data itself where there is nothing to take out", () => {
        const data = { html: "<p>hubsome</p>", list: [{ a: 1 }], none: null };
        assert.equal(withoutEditorCardMarkData(data), data);
        assert.equal(withoutEditorCardAssetData(data), data);
    });
    it("has the css and js of the content alone where it is read only, a description its html", async () => {
        const item: Record<string, any> = { ...(await compileSiteContent([tabs, card("css", "p { color: red; }")])), description: [tabs], note: [tabs], field: [{ code: "note_css" }], note_css: "mine", theme_css: "x" };
        await extendEditorFields(item, [{ code: "description", type: "editor" }, { code: "note", type: "editor" }, { code: "note_css", type: "text" }]);
        const result = withoutEditorCardAssetData(item);
        assert.equal(result.css, "p { color: red; }");
        assert.equal(result.js, null);
        assert.ok(!("_inject" in result || "description_css" in result || "description_js" in result || "note_js" in result));
        assert.equal(result.note_css, "mine");
        assert.equal(result.theme_css, "x");
        assert.match(result.description_html, /^<div class="hs-tabs">/);
    });
});

describe("the cards of hubsome", () => {
    it("name the cards whose classes they use", () => {
        for (const definition of getEditorCardDefinitionAll()) {
            const source = definition.render.toString();
            const uses = /c\("button(-[a-z]+)?"\)/.test(source);
            assert.equal(definition.type === "button" ? true : uses, definition.type === "button" || (definition.include ?? []).includes("button"), definition.type);
        }
    });
    it("have the styles that are written for them", () => {
        for (const type of Object.keys(cardStyle)) {
            assert.ok(getEditorCardDefinitionAll().find(item => item.type === type)?.style, type);
        }
    });
});
