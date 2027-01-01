/**
 * the css and js of the partials of the website (scripts/core/engine/extension): a page gets those of the partials it
 * shows, once for each. run with `npm test` after a build (`node --test` on the compiled files)
 */
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

// the engine only loads after the core (circular imports)
import "../scripts/core/index.js";
import { Engine, extension } from "../scripts/core/engine/index.js";
import { templateScriptPlace } from "../scripts/core/engine/extension/template-script.js";
import { toPartialScopeStyle, withPartialScope } from "../scripts/core/engine/extension/partial-scope.js";
import { editorCardScriptPlace, withEditorCardAssetPart } from "../scripts/editor/card-asset.js";
import { toEditorPartial } from "../scripts/editor/card-partial.js";
import { resetCache, seedCache } from "./support/cache.js";

const inject = '<style data-core-type="inject">.page {}</style>';
/**
 * what a selector of the css of a partial is limited with
 */
function within(name: string): string {
    return `:where([data-partial-scope~=${name}],[data-partial-scope~=${name}] *)`;
}

/** the css of the partial "banner" as a page gets it */
const bannerStyle = `.banner${within("banner")}{color:red}`;
let directory: string;
let engine: Engine;
/** renders the block of `{{#later}}` - as an async block does once the page is sent */
let later: (() => string) | null = null;

/**
 * a page with the content given, in a layout with the css of the page in its head
 */
async function render(content: string, context: Record<string, unknown> = {}, data: Record<string, unknown> = {}): Promise<string> {
    return await engine.renderViewFromFile(path.join(directory, "page.hbs"), { ...context, layout: "default", compile: { content }, data });
}

/**
 * the names of the partials whose css is in some html, in their order
 */
function names(html: string): string[] {
    return Array.from(html.matchAll(/<style data-core-type="partial" data-partial="([^"]+)">/g), match => match[1]!);
}

before(async function () {
    directory = await fs.mkdtemp(path.join(os.tmpdir(), "hubsome-partial-"));
    await fs.mkdir(path.join(directory, "layouts"));
    await fs.writeFile(path.join(directory, "layouts/default.hbs"), `<html><head><link rel="stylesheet">${inject}</head><body>{{#if footer}}{{> footer}}{{/if}}{{{view}}}</body></html>`);
    await fs.writeFile(path.join(directory, "page.hbs"), "<main>{{{content}}}</main>");
    await fs.mkdir(path.join(directory, "partials/card"), { recursive: true });
    await fs.writeFile(path.join(directory, "partials/card/teaser.hbs"), "<a>{{title}}</a>");
    await fs.writeFile(path.join(directory, "partials/card/teaser.css"), "/* a note */\n.teaser { color: red; }\n");
    await fs.writeFile(path.join(directory, "partials/note.hbs"), "<em></em>");
    await fs.writeFile(path.join(directory, "partials/unused.css"), ".unused {}");
    engine = new Engine({
        extension,
        layout_directory: path.join(directory, "layouts"),
        partial_directory: path.join(directory, "partials"),
        helpers: {
            later(this: unknown, options: { fn: (context: unknown) => string }) {
                later = () => options.fn(this);
                return "";
            }
        }
    });
    engine.registerPartial("banner", "<p>{{title}}</p>", ".banner { color: red; }");
    engine.registerPartial("box", "<div>{{> banner}}{{#> @partial-block}}{{/@partial-block}}</div>", ".box { color: blue; }");
    engine.registerPartial("footer", "<footer></footer>", ".footer { color: red; }");
    engine.registerPartial("plain", "<i></i>");
});

after(async () => await fs.rm(directory, { recursive: true, force: true }));

describe("the css of the partials of a page", function () {
    it("is in the head once, however often the partial is shown - before the css of the page", async function () {
        const html = await render("{{> banner title=1}}{{> banner title=2}}");
        assert.match(html, /<p data-partial-scope="banner">1<\/p><p data-partial-scope="banner">2<\/p>/);
        assert.deepEqual(names(html), ["banner"]);
        assert.ok(html.indexOf(bannerStyle) > html.indexOf("<link"));
        assert.ok(html.indexOf(bannerStyle) < html.indexOf(inject));
        assert.ok(html.indexOf(inject) < html.indexOf("</head>"));
    });

    it("is there for a partial within another one and in the layout", async function () {
        assert.deepEqual(names(await render("{{#> box}}x{{/box}}", { footer: true })), ["box", "banner", "footer"]);
    });

    it("is not there for a partial the page does not show, and not kept from the page before", async function () {
        await render("{{> banner}}");
        assert.deepEqual(names(await render("{{#if shown}}{{> banner}}{{/if}}{{> plain}}")), []);
        assert.deepEqual(names(await render("{{#if shown}}{{> banner}}{{/if}}", { shown: true })), ["banner"]);
    });

    it("comes with the html of a partial shown once the page is rendered, if the page does not have it", async function () {
        const html = await render("{{#later}}{{> banner title=1}}{{> banner title=2}}{{/later}}");
        assert.deepEqual(names(html), []);
        assert.equal(later!(), `<style data-core-type="partial" data-partial="banner">${bannerStyle}</style><p data-partial-scope="banner">1</p><p data-partial-scope="banner">2</p>`);
        await render("{{> banner}}{{#later}}{{> banner title=1}}{{/later}}");
        assert.equal(later!(), '<p data-partial-scope="banner">1</p>');
    });

    it("is the one of a partial given for a single render", async function () {
        const partials = { banner: { html: "<b>draft</b>", css: ".draft { color: red; }" } };
        const html = await render("{{> box}}", {}, { partials });
        assert.match(html, /<b data-partial-scope="banner">draft<\/b>/);
        assert.ok(html.includes(`data-partial="banner">.draft${within("banner")}{color:red}</style>`));
        assert.doesNotMatch(await render("{{> box}}"), /draft/);
    });

    it("is the file beside a partial of the theme", async function () {
        const html = await render("{{> card/teaser title=1}}{{> card/teaser title=2}}{{> note}}");
        assert.match(html, /<a>1<\/a><a>2<\/a><em><\/em>/);
        assert.deepEqual(names(html), ["card/teaser"]);
        assert.match(html, /data-partial="card\/teaser">\.teaser\{color:red\}</);
        assert.deepEqual(names(await render("{{> note}}")), []);
    });

    it("is the one of the file, if a partial made in the backend has the same name", async function () {
        engine.registerPartial("note", "<u></u>", ".note {}");
        const html = await render("{{> note}}");
        assert.match(html, /<em><\/em>/);
        assert.deepEqual(names(html), []);
    });

    it("follows the file while the views are not cached, and keeps css that can not be parsed from failing the page", async function () {
        const file = path.join(directory, "partials/note.css");
        await fs.writeFile(file, ".note { color: blue; } } .broken {");
        assert.match(await render("{{> note}}"), /data-partial="note">[^<]*\.note\{color:/);
        await fs.rm(file);
        assert.deepEqual(names(await render("{{> note}}")), []);
    });

    it("is followed by the one of the file beside the view - before the css of the page", async function () {
        const file = path.join(directory, "page.css");
        const view = '<style data-core-type="view">main{color:red}</style>';
        await fs.writeFile(file, "main { color: red; }");
        try {
            const html = await render("{{> banner}}");
            assert.ok(html.indexOf(view) > html.indexOf(bannerStyle));
            assert.ok(html.indexOf(view) < html.indexOf(inject));
            assert.ok((await render("")).includes(view));
            assert.ok(!(await engine.renderString("{{> banner}}", {}, { layout: "default", document: true })).includes(view));
        } finally {
            await fs.rm(file);
        }
        assert.doesNotMatch(await render(""), /data-core-type="view"/);
    });

    it("of the view is kept with the compiled view, if the views are cached", async function () {
        const view = path.join(directory, "cached.hbs");
        const file = path.join(directory, "cached.css");
        await fs.writeFile(view, "<p></p>");
        await fs.writeFile(file, "p { color: red; }");
        const cached = async () => await engine.renderViewFromFile(view, { layout: "default", cache: true });
        assert.match(await cached(), /p\{color:red\}/);
        await fs.writeFile(file, "p { color: green; }");
        assert.match(await cached(), /p\{color:red\}/);
        assert.match(await engine.renderViewFromFile(view, { layout: "default" }), /p\{color:green\}/);
    });

    it("is left out of a string that is no page, e.g. a mail", async function () {
        assert.equal(await engine.renderString("{{> banner title=1}}", {}), "<p>1</p>");
        assert.deepEqual(names(await engine.renderString("{{> banner title=1}}", {}, { layout: "default", document: true })), ["banner"]);
    });
});

describe("the js of the partials of a page", function () {
    /** the scripts of the partials in some html */
    const scripts = (html: string) => Array.from(html.matchAll(/<script[^>]* data-core-type="content"[^>]*>([\s\S]*?)<\/script>/g), match => match[1]!);
    const show = (content: string, data: Record<string, unknown> = {}) => render(`${content}{{{place}}}`, { place: editorCardScriptPlace }, data);

    before(() => engine.registerPartial("counter", "<b>0</b>", null, "count('</script>');"));

    it("runs once, however often the partial is shown, also within another one", async function () {
        engine.registerPartial("counters", "<div>{{> counter}}{{> counter}}</div>");
        const html = await show("{{> counters}}{{> counter}}");
        assert.deepEqual(scripts(html), ["count('<\\/script>');"]);
        assert.match(html, /type="module"/);
        assert.doesNotMatch(html, /editor-content-asset/);
    });

    it("is not there for a partial the page does not show", async function () {
        assert.deepEqual(scripts(await show("{{#if shown}}{{> counter}}{{/if}}")), []);
    });

    it("comes with the html of a partial shown once the page is rendered", async function () {
        await show("{{#later}}{{> counter}}{{/later}}");
        assert.equal(scripts(withEditorCardAssetPart(later!())).length, 1);
    });

    it("is the one of a partial given for a single render", async function () {
        const partials = { counter: { html: "<b>draft</b>", js: "draft();" } };
        assert.deepEqual(scripts(await show("{{> counter}}", { partials })), ["draft();"]);
    });

    it("is the file beside a partial of the theme - left out if it can not be parsed", async function () {
        const file = path.join(directory, "partials/note.js");
        await fs.writeFile(file, "/* a note */\nnote( 1 );\n");
        assert.deepEqual(scripts(await show("{{> note}}{{> note}}")), ["note(1);"]);
        await fs.writeFile(file, "note(");
        assert.deepEqual(scripts(await show("{{> note}}")), []);
        await fs.rm(file);
        assert.deepEqual(scripts(await show("{{> note}}")), []);
    });

    it("is left out of a string that is no page", async function () {
        assert.equal(await engine.renderString("{{> counter}}", {}), "<b>0</b>");
    });
});

describe("the scope of the css of a partial", function () {
    const mark = (html: string) => withPartialScope("a", html).replaceAll(' data-partial-scope="a"', "!");

    it("marks the outermost elements only", function () {
        assert.equal(mark("text <div class='>'><p>x</p></div><!-- <i> --><img src=x><br/><b>y</b>"), "text <div! class='>'><p>x</p></div><!-- <i> --><img! src=x><br!/><b!>y</b>");
        assert.equal(mark("<li>1<li>2<ul><li>3</ul>"), "<li!>1<li!>2<ul><li>3</ul>");
        assert.equal(mark("<svg><path/><g/></svg><p>x</p>"), "<svg!><path/><g/></svg><p!>x</p>");
    });

    it("reads no tags in a script, and copes with elements that are not closed or not opened", function () {
        assert.equal(mark('<script>"</div><b>"</script><p>x</p>'), '<script>"</div><b>"</script><p!>x</p>');
        assert.equal(mark("</div><p>x</p><main><i>"), "</div><p!>x</p><main!><i>");
        assert.equal(mark("1 < 2"), "1 < 2");
    });

    it("keeps the names of a partial that begins with the same element", function () {
        const inner = withPartialScope("b", "<p id=x>x</p>");
        assert.equal(withPartialScope("a", inner), '<p data-partial-scope="b a" id=x>x</p>');
        assert.equal(withPartialScope("b", inner), inner);
    });

    it("limits what each selector selects, without a change of its weight", function () {
        const style = (css: string) => toPartialScopeStyle("a", css).replaceAll(within("a"), "!");
        assert.equal(style("* { color: red; }"), "!{color:red}");
        assert.equal(style(".dark .x:hover::before, p { color: red; }"), ".dark .x:hover!:before,p!{color:red}");
        assert.equal(style(".x { color: red; &:hover { color: tan; } > p { gap: 0; } }"), ".x!{color:red;&:hover!{color:tan}&>p!{gap:0}}");
        assert.equal(style("@media print { p { color: red; } }"), "@media print{p!{color:red}}");
        assert.equal(style(":scope { --x: 1; }"), "[data-partial-scope~=a]!{--x:1}");
    });

    it("leaves what holds for the page as it is, and nothing outside after a bracket too many", function () {
        assert.equal(toPartialScopeStyle("a", "@keyframes fade { to { opacity: 0; } }"), "@keyframes fade{to{opacity:0}}");
        assert.equal(toPartialScopeStyle("a", ".x { color: red; } } * { color: red; }"), `.x${within("a")}{color:red}`);
    });
});

describe("the card \"partial\" of the editor", function () {
    const template = (code: string, data: Record<string, unknown> = {}) => ({ uuid: `uuid-${code}`, type: "partial", kind: "site", code, ...data });
    const card = (code: string) => toEditorPartial(`uuid-${code}`);

    before(function () {
        engine.registerPartial("loop", `<i>loop</i>${card("loop")}`);
        engine.registerPartial("ping", `<i>ping</i>${card("pong")}`);
        engine.registerPartial("pong", `<i>pong</i>${card("ping")}`);
        engine.registerPartial("mail", "<i>mail</i>");
        seedCache({ template: [template("banner"), template("loop"), template("ping"), template("pong"), template("mail", { kind: "email" }), template("unregistered")] });
    });

    after(() => resetCache());

    it("shows the partial with the data around it and its css, as often as it is there", async function () {
        const html = await render(`${card("banner")}${card("banner")}`, { title: "Hello" });
        assert.match(html, /<main><p data-partial-scope="banner">Hello<\/p><p data-partial-scope="banner">Hello<\/p><\/main>/);
        assert.deepEqual(names(html), ["banner"]);
    });

    it("shows it in a block that is rendered once the page is sent", async function () {
        await render(`{{#later}}${card("banner")}{{/later}}`, { title: "Hello" });
        assert.match(later!(), /<p data-partial-scope="banner">Hello<\/p>$/);
    });

    it("follows the identifier of the partial", async function () {
        engine.registerPartial("renamed", "<b>renamed</b>");
        seedCache({ template: [template("banner", { code: "renamed" })] });
        assert.match(await render(card("banner")), /<main><b>renamed<\/b><\/main>/);
        seedCache({ template: [template("banner"), template("loop"), template("ping"), template("pong"), template("mail", { kind: "email" }), template("unregistered")] });
    });

    it("shows nothing for a partial that is gone, is not registered or is none of the website", async function () {
        assert.match(await render(`${card("gone")}${card("unregistered")}${card("mail")}`), /<main><\/main>/);
    });

    it("does not show a partial within itself, also by way of another one", async function () {
        assert.match(await render(card("loop")), /<main><i>loop<\/i><\/main>/);
        assert.match(await render(card("ping")), /<main><i>ping<\/i><i>pong<\/i><\/main>/);
    });

    it("shows the draft of the partial in its preview", async function () {
        const partials = { banner: { html: "<b>draft</b>" } };
        assert.match(await render(card("banner"), {}, { partials }), /<main><b>draft<\/b><\/main>/);
    });
});

describe("the js of the view of a page", function () {
    const viewScript = '<script type="module" data-core-type="view">view("<\\/script>");</script>';
    let file: string;

    /**
     * a page in a layout with the places given
     */
    async function renderIn(place: string, content: string): Promise<string> {
        await fs.writeFile(path.join(directory, "layouts/script.hbs"), `<html><head></head><body>{{{view}}}${place}</body></html>`);
        return await engine.renderViewFromFile(path.join(directory, "page.hbs"), { layout: "script", compile: { content } });
    }

    before(async function () {
        file = path.join(directory, "page.js");
        await fs.writeFile(file, 'view("</script>");');
        engine.registerPartial("scripted", "<b></b>", null, "partial();");
    });

    after(async function () {
        await fs.rm(file);
        await fs.rm(path.join(directory, "layouts/script.hbs"));
        engine.unregisterPartial("scripted");
    });

    it("comes after the js of the partials, each once - with and without a place for the scripts of the cards", async function () {
        for (const place of [templateScriptPlace, `${editorCardScriptPlace}${templateScriptPlace}`]) {
            const html = await renderIn(place, "{{> scripted}}{{> scripted}}");
            assert.equal(html.match(/partial\(\);/g)?.length, 1);
            assert.equal(html.split(viewScript).length, 2);
            assert.ok(html.indexOf("partial();") < html.indexOf(viewScript));
            assert.doesNotMatch(html, /<!--/);
        }
    });

    it("has the same name for a partial in both places, so an async block does not run it again", async function () {
        const name = (html: string) => html.match(/data-content="([^"]+)">partial\(\);/)?.[1];
        const own = name(await renderIn(templateScriptPlace, "{{> scripted}}"));
        assert.ok(own);
        assert.equal(own, name(await renderIn(editorCardScriptPlace, "{{> scripted}}")));
    });

    it("is left out without a place, and the js of a partial that is not shown as well", async function () {
        assert.doesNotMatch(await renderIn("", "{{> scripted}}"), /<script/);
        assert.doesNotMatch(await renderIn(templateScriptPlace, "{{#if shown}}{{> scripted}}{{/if}}"), /partial\(\)/);
    });

    it("has its place in every layout of the backend with scripts", async function () {
        const layouts = path.join(import.meta.dirname, "../views/layouts");
        for (const name of ["default", "signin", "setup"]) {
            assert.ok((await fs.readFile(path.join(layouts, `${name}.hbs`), "utf-8")).includes(templateScriptPlace), name);
        }
    });
});
