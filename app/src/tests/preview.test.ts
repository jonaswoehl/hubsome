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
});
