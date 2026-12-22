/**
 * the ids of the cards of the editor (shared/sanitize.ts) and its patterns (editor/pattern.ts). run with `npm test` after
 * a build (`node --test` on the compiled files)
 */
import { afterEach, describe, it } from "node:test";
import assert from "node:assert/strict";

import "../scripts/core/index.js";
import type { EditorContent } from "@src/types/index.js";
import { sanitizeEditorWrite, runUntrusted } from "../scripts/shared/sanitize.js";
import { toEditorBlocks, editorCardHtml } from "../scripts/editor/editor.js";
import { walkEditorContent } from "../scripts/editor/editor-card.js";
import { clearEditorPatternRegistered, getEditorPatternList, registerEditorPattern } from "../scripts/editor/pattern.js";

function getIds(content: EditorContent[]): (string | undefined)[] {
    const id: (string | undefined)[] = [];
    walkEditorContent(content, item => {
        id.push(item.id);
    });
    return id;
}

const section = (id: string | undefined, content: unknown[]): EditorContent => ({ ...(id ? { id } : {}), type: "section", data: JSON.stringify({ content }) });

describe("the id of a card", function () {
    it("is given to every card without one, on every level", function () {
        const ids = getIds(sanitizeEditorWrite([{ type: "separator" }, section(undefined, [{ type: "markdown", data: "a" }])]));
        assert.equal(ids.length, 3);
        assert.equal(new Set(ids).size, 3);
        assert.ok(ids.every(id => /^[a-z0-9]{12}$/.test(id ?? "")));
    });

    it("stays when the content is saved again", function () {
        const saved = sanitizeEditorWrite([section(undefined, [{ type: "markdown", data: "a" }])]);
        assert.deepEqual(sanitizeEditorWrite(saved), saved);
        assert.deepEqual(toEditorBlocks(saved, editorCardHtml, "description"), saved);
    });

    it("is new for a copy and for one that is none", function () {
        const ids = getIds(sanitizeEditorWrite([
            { id: "abcdef123456", type: "markdown", data: "a" },
            section("abcdef123456", [{ id: "abcdef123456", type: "markdown", data: "b" }]),
            { id: "\"><script>", type: "markdown", data: "c" }
        ]));
        assert.equal(ids[0], "abcdef123456");
        assert.equal(new Set(ids).size, 4);
        assert.ok(ids.every(id => /^[a-z0-9]+$/.test(id ?? "")));
    });

    it("is kept for a writer that is not trusted", function () {
        const [item] = runUntrusted(() => sanitizeEditorWrite([{ id: "abcdef123456", type: "html", data: "<b>x</b>" }]));
        assert.deepEqual(item, { id: "abcdef123456", type: "html", data: "<b>x</b>" });
    });
});

describe("the patterns of the editor", function () {
    afterEach(() => clearEditorPatternRegistered());

    it("come with their cards, their types and their depth", function () {
        const hero = getEditorPatternList(null, "de").find(item => item.code === "hero");
        assert.deepEqual(hero?.card.sort(), ["button", "markdown-wysiwyg", "section"]);
        assert.equal(hero?.depth, 2);
        assert.match(String(hero?.content[0]?.data), /Überschrift/);
    });

    it("are taken from the theme and the extensions, with a title per language", function () {
        registerEditorPattern("shop", { code: "teaser", title: "Teaser", content: [{ type: "columns", data: { column: [{}, {}] } }] });
        const list = getEditorPatternList([{ code: "intro", title: { en: "Intro", de: "Einstieg" }, content: [{ type: "markdown", data: "# x" }] }], "de");
        assert.deepEqual(list.slice(0, 2).map(item => [item.code, item.title, item.depth]), [["theme/intro", "Einstieg", 1], ["shop/teaser", "Teaser", 2]]);
    });

    it("are left out when a card does not exist, and refused without what they need", function () {
        assert.equal(getEditorPatternList([{ code: "x", title: "X", content: [{ type: "gone/card", data: "" }] }], "en").some(item => item.code === "theme/x"), false);
        assert.throws(() => registerEditorPattern("shop", { code: "Bad Code", title: "x", content: [{ type: "markdown" }] }), /code of a pattern/);
        assert.throws(() => registerEditorPattern("shop", { code: "empty", title: "x", content: [] }), /needs a title and content/);
    });
});
