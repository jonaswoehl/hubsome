/**
 * the drafts of the previews of the backend (shared/preview) and the preview of the content of a page or post
 * (editor/preview). run with `npm test` after a build (`node --test` on the compiled files)
 */
import { describe, it, afterEach, mock } from "node:test";
import assert from "node:assert/strict";

// the conversion of the content reaches the engine, which only loads after the core (circular imports)
import "../scripts/core/index.js";
import { createPreviewDraft, isPreviewRequest, previewQueryName } from "../scripts/shared/preview.js";
import { applyContentPreview, clearContentPreview, getContentPreview, setContentPreview } from "../scripts/editor/preview.js";
import { compileSiteContent } from "../scripts/shared/convert.js";
import { clearEditorCardRegistered, editorTextMark, markEditorCardText, registerEditorCard } from "../scripts/editor/editor-card.js";
import { parseMarkdownBlock, type MarkdownBlock } from "../scripts/editor/markdown-block.js";
import type { Site } from "@src/types/index.js";

/**
 * a mark of a text as the preview of the content gets it - see `editorTextMark`
 */
function mark(payload: string): string {
    return editorTextMark.start + Array.from(payload, character => String.fromCodePoint(editorTextMark.offset + character.charCodeAt(0))).join("") + editorTextMark.end;
}

describe("a draft of a preview", () => {
    afterEach(() => mock.timers.reset());

    it("belongs to its session and key", () => {
        const draft = createPreviewDraft<string>();
        draft.set("session-a", "page:1", "A");
        draft.set("session-a", "page:2", "B");
        assert.equal(draft.get("session-a", "page:1"), "A");
        assert.equal(draft.get("session-a", "page:2"), "B");
        assert.equal(draft.get("session-b", "page:1"), null);
        draft.clear("session-a", "page:1");
        assert.equal(draft.get("session-a", "page:1"), null);
        assert.equal(draft.get("session-a", "page:2"), "B");
    });
    it("is gone after an hour without a change", () => {
        mock.timers.enable({ apis: ["Date"], now: 0 });
        const draft = createPreviewDraft<string>();
        draft.set("session", "theme", "value");
        mock.timers.tick(59 * 60 * 1000);
        assert.equal(draft.get("session", "theme"), "value");
        mock.timers.tick(2 * 60 * 1000);
        assert.equal(draft.get("session", "theme"), null);
    });
    it("is asked for by the parameter of a preview", () => {
        assert.equal(isPreviewRequest({ [previewQueryName.theme]: "1" }), true);
        assert.equal(isPreviewRequest({ [previewQueryName.content]: "" }), true);
        assert.equal(isPreviewRequest({ page: "1" }), false);
        assert.equal(isPreviewRequest(undefined), false);
    });
});

describe("the preview of the content", () => {
    const page = { _resource: "page", uuid: "0f8fad5b-d9cb-469f-a165-70867728950e" } as const;
    const query = { [previewQueryName.content]: "1" };
    afterEach(() => clearContentPreview("session", "page", page.uuid));

    it("is shown only with its parameter, to its session, for its item", () => {
        const content = [{ type: "markdown", data: "Draft" }];
        setContentPreview("session", "page", page.uuid, content);
        assert.deepEqual(getContentPreview("session", query, page), content);
        assert.equal(getContentPreview("session", {}, page), null);
        assert.equal(getContentPreview("other", query, page), null);
        assert.equal(getContentPreview(null, query, page), null);
        assert.equal(getContentPreview("session", query, { ...page, _resource: "post" }), null);
        assert.equal(getContentPreview("session", query, { ...page, uuid: "7c9e6679-7425-40de-944b-e07fc1f90ae7" }), null);
    });
    it("renders the item with the draft, the item itself unchanged", async () => {
        const site = { ...page, html: "<p>Saved</p>", css: null, js: null, content: [] } as unknown as Site;
        const preview = await applyContentPreview(site, [{ type: "markdown", data: "Draft" }]);
        assert.match(preview.html ?? "", /Draft/);
        assert.equal(site.html, "<p>Saved</p>");
        assert.equal(preview.uuid, page.uuid);
    });
    it("marks each card with its id, also a card within a card - the website does not", async () => {
        const content = [
            { id: "outer01", type: "callout", data: JSON.stringify({ variant: "info", body: [{ id: "inner01", type: "markdown", data: "Inner" }] }) },
            { id: "plain01", type: "markdown", data: "Plain" },
            // an id that is none is not written into the page
            { id: "x --> <b>", type: "markdown", data: "Other" }
        ];
        const site = { ...page, html: null, css: null, js: null, content: [] } as unknown as Site;
        const html = (await applyContentPreview(site, content)).html ?? "";
        assert.match(html, /^\{\{!-- hubsome:editor-card-asset callout --\}\}<!-- hubsome:card outer01 --><aside[\s\S]*<!-- hubsome:card inner01 -->[\s\S]*Inner[\s\S]*<!-- \/hubsome:card inner01 -->[\s\S]*<\/aside><!-- \/hubsome:card outer01 -->/);
        assert.match(html, /<!-- hubsome:card plain01 -->[\s\S]*Plain[\s\S]*<!-- \/hubsome:card plain01 -->/);
        assert.match(html, /Other/);
        assert.doesNotMatch(html, /<b>|hubsome:card x/);
        assert.doesNotMatch((await compileSiteContent(content)).html ?? "", /hubsome:card/);
    });
});

describe("the blocks of a text in markdown", () => {
    /**
     * the blocks of a text that are edited, and how many are not - each with its source where it says
     */
    function read(markdown: string): { block: MarkdownBlock[]; locked: number; html: string } {
        const block: MarkdownBlock[] = [];
        let locked = 0;
        const html = parseMarkdownBlock(markdown, item => {
            if (item) {
                assert.equal(markdown.slice(item.start, item.start + item.source.length), item.source);
            }
            if (item?.part) {
                block.push(item);
            } else {
                locked++;
            }
            return ["‹", "›"];
        });
        return { block, locked, html };
    }

    it("are found at their place, also within lists and quotes", () => {
        const { block, locked } = read("# Title\n\nA **bold** text\nwith a line\n\n1. 1\n2. two\n   - nested\n\n> quote\n\nTitle\n\n- [ ] task");
        assert.deepEqual(block.map(item => [item.start, item.kind, item.source]), [
            [2, "heading", "Title"],
            [9, "paragraph", "A **bold** text\nwith a line"],
            [41, "item", "1"],
            [46, "item", "two"],
            [55, "item", "nested"],
            [65, "paragraph", "quote"],
            [72, "paragraph", "Title"],
            [85, "item", "task"]
        ]);
        assert.equal(locked, 0);
    });
    it("are an empty entry of a list as well", () => {
        const { block } = read("1. a\n2. \n3. b");
        assert.deepEqual(block.map(item => [item.start, item.source]), [[3, "a"], [8, ""], [12, "b"]]);
    });
    it("carry the source around their elements", () => {
        const { block } = read('__a *b*__ [c](/d "e") `` f` `` <https://g.h> ~~i~~');
        assert.deepEqual(block[0]!.part, [
            { tag: "STRONG", open: "__", close: "__" },
            { tag: "EM", open: "*", close: "*" },
            { tag: "A", open: "[", close: '](/d "e")' },
            { tag: "CODE", open: "`` ", close: " ``" },
            { tag: "A", open: "<", close: ">" },
            { tag: "DEL", open: "~~", close: "~~" }
        ]);
    });
    it("are not edited with an image, html, quoted lines or an expression, and not marked with a part of one", () => {
        assert.deepEqual([read("![a](/b.png) c").locked, read("a <u>b</u>").locked, read("> a\n> b").locked], [1, 1, 1]);
        // an expression that is whole is shown in the editor
        assert.deepEqual([read("a {{b}}").locked, read("{{#if a}}b{{/if}} {{{c}}}").locked], [1, 1]);
        for (const markdown of ["{{#if a}}", "a {{/if}}", "{{else}}", "a {{b", "}} a {{", "&#123;{b}}"]) {
            assert.deepEqual({ ...read(markdown), html: null }, { block: [], locked: 0, html: null });
            assert.doesNotMatch(read(markdown).html, /[‹›]/);
        }
        // code within a list - what follows it in the list is not searched
        assert.deepEqual(read("- a\n\n  ```\n  b\n  ```\n- b\n\nc").block.map(item => item.source), ["a", "c"]);
        // the lexer changes the text
        assert.equal(read("a\r\n\r\nb").block.length, 0);
    });
    it("are shown as without the marks", async () => {
        const { marked } = await import("marked");
        for (const markdown of ["# A *b*", "**(a)** b_c_ *d*", "- a\n- b\n  1. c\n\n     d\n- [x] e", "> a\n> b\n\n| a | b |\n|---|---|\n| c | d |", "a  \nb\n***\n<div>c</div>"]) {
            assert.equal(read(markdown).html.replace(/[‹›]/g, ""), marked.parse(markdown, { async: false }));
        }
    });
});

describe("the texts of the preview of the content", () => {
    afterEach(() => clearEditorCardRegistered());

    const definition = {
        type: "note",
        kind: "element" as const,
        title: "Note",
        output: "html" as const,
        field: [
            { code: "title", label: "Title", type: "text" as const, translate: true },
            { code: "body", label: "Body", type: "markdown" as const, translate: true },
            { code: "link", label: "Link", type: "url" as const },
            { code: "points", label: "Points", type: "lines" as const, translate: true },
            {
                code: "item",
                label: "Items",
                type: "list" as const,
                field: [
                    { code: "text", label: "Text", type: "text" as const, translate: true },
                    { code: "count", label: "Count", type: "text" as const, translate: true, inline: false }
                ]
            },
            { code: "content", label: "Content", type: "editor" as const }
        ],
        render: (data: Record<string, unknown>) => `<h2>${String(data.title)}</h2>${String(data.content ?? "")}`
    };
    const data = {
        title: "Hello",
        body: "**Bold**",
        link: "/about",
        points: ["One", "Two"],
        item: [{ text: "First", count: "3" }],
        content: [{ id: "inner01", type: "shop/note", data: JSON.stringify({ title: "Inner" }) }]
    };

    it("marks each text the preview can edit with the id of its card and its path - not markdown, not inline false, not the cards within it", () => {
        registerEditorCard("shop", definition);
        const marked = JSON.parse(markEditorCardText({ id: "card01", type: "shop/note", data: JSON.stringify(data) }).data);
        assert.equal(marked.title, `${mark('card01 ["title"]')}Hello${mark("")}`);
        assert.deepEqual(marked.points, [`${mark('card01 ["points",0]')}One${mark("")}`, `${mark('card01 ["points",1]')}Two${mark("")}`]);
        assert.equal(marked.item[0].text, `${mark('card01 ["item",0,"text"]')}First${mark("")}`);
        assert.equal(marked.item[0].count, "3");
        assert.equal(marked.body, "**Bold**");
        assert.equal(marked.link, "/about");
        assert.deepEqual(marked.content, data.content);
        // a card without an id has nothing to be found by
        assert.equal(markEditorCardText({ type: "shop/note", data: JSON.stringify(data) }).data, JSON.stringify(data));
    });
    it("is marked for the iframe of the preview only - each card with its own texts", async () => {
        registerEditorCard("shop", definition);
        const content = [{ id: "card01", type: "shop/note", data: JSON.stringify(data) }];
        const html = (await compileSiteContent(content, { marker: true, text: true })).html ?? "";
        assert.ok(html.includes(`<h2>${mark('card01 ["title"]')}Hello${mark("")}</h2>`));
        assert.ok(html.includes(`<h2>${mark('inner01 ["title"]')}Inner${mark("")}</h2>`));
        assert.ok(!(await compileSiteContent(content, { marker: true })).html!.includes(editorTextMark.start));
        const site = { _resource: "page", uuid: "0f8fad5b-d9cb-469f-a165-70867728950e", html: null, css: null, js: null, content: [] } as unknown as Site;
        assert.ok(!(await applyContentPreview(site, content)).html!.includes(editorTextMark.start));
        assert.ok((await applyContentPreview(site, content, { text: true })).html!.includes(editorTextMark.start));
    });
    it("marks the blocks of a text in markdown, of a card of text and of a field", async () => {
        const plan = (feature: string) => ({ uuid: "0f8fad5b-d9cb-469f-a165-70867728950e", feature });
        const html = (await compileSiteContent([
            { id: "text01", type: "markdown-wysiwyg", data: "## Größe\n\nText" },
            { id: "toc01", type: "toc", data: JSON.stringify({ depth: "2" }) },
            { id: "quote01", type: "quote", data: JSON.stringify({ quote: " Quoted" }) },
            // two fields with the same text - the card does not say which one it renders
            { id: "plan01", type: "pricing", data: JSON.stringify({ plan: [plan("- Same"), plan("- Same"), plan("- Other")] }) }
        ], { marker: true, text: true })).html ?? "";
        const block = (source: string, start: number, kind: string, path: (string | number)[]) => JSON.stringify({ path, block: { start, source, kind, part: [] } });
        assert.ok(html.includes(`>${mark(`text01 ${block("Größe", 3, "heading", []).replace("ö", "\\u00f6").replace("ß", "\\u00df")}`)}Größe${mark("")}</h2>`));
        assert.ok(html.includes(`${mark(`text01 ${block("Text", 10, "paragraph", [])}`)}Text${mark("")}`));
        assert.ok(html.includes(`${mark(`quote01 ${block("Quoted", 1, "paragraph", ["quote"])}`)}Quoted${mark("")}`));
        assert.ok(html.includes(`${mark(`plan01 ${block("Other", 2, "item", ["plan", 2, "feature"])}`)}Other${mark("")}`));
        assert.match(html, /<li>Same<\/li>/);
        // the table of contents and the id of the heading are without the marks
        assert.match(html, /<a href="#grosse">Größe<\/a>/);
    });
});
