/**
 * the ranking of the search of the website (scripts/search/rank.ts), the lines of the versions (scripts/shared/diff.ts)
 * and the feeds (routes/frontend/feed.ts). run with `npm test` after a build
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { fold, getExcerpt, getTerms, highlight, rankItems, toPlainText } from "../scripts/search/rank.js";
import { diffLines, foldLines } from "../scripts/shared/diff.js";

const property = (item: { title: string; html: string }) => ({ title: { value: item.title, weight: 10 }, html: { value: item.html, weight: 1 } });
const find = (items: { title: string; html: string }[], query: string) => rankItems(items, query, property).map(({ item }) => item.title);

describe("the search of the website", function () {
    it("puts a hit in the title before one in the text, and a whole word before a part of one", function () {
        assert.deepEqual(find([
            { title: "Garten", html: "<p>Apfel</p>" },
            { title: "Apfelbaum", html: "" },
            { title: "Apfel", html: "" }
        ], "apfel"), ["Apfel", "Apfelbaum", "Garten"]);
    });

    it("needs every word, wherever it is", function () {
        const items = [{ title: "Projekt", html: "mit Apfel und Birne" }, { title: "Birne", html: "" }];
        assert.deepEqual(find(items, "birne apfel"), ["Projekt"]);
    });

    it("does not care about case, accents and the spelling of umlauts", function () {
        const items = [{ title: "Müller & Söhne", html: "Café, Straße" }];
        for (const query of ["mueller", "MÜLLER", "cafe", "café", "strasse", "Straße"]) {
            assert.equal(find(items, query).length, 1, query);
        }
    });

    it("searches the text a reader sees, not the markup or the expressions of a template", function () {
        const items = [{ title: "x", html: "<div class=\"grid\">{{#if secret}}Hallo{{/if}}<script>var token</script></div>" }];
        assert.deepEqual([find(items, "hallo").length, find(items, "div").length, find(items, "secret").length, find(items, "token").length], [1, 0, 0, 0]);
    });

    it("finds nothing without a word", function () {
        assert.deepEqual(find([{ title: "a", html: "" }], " ?! "), []);
    });

    it("marks the words in an escaped text", function () {
        assert.equal(highlight("<b>Größe</b> & groesse", "größe"), "&lt;b&gt;<mark>Größe</mark>&lt;/b&gt; &amp; <mark>groesse</mark>");
        assert.equal(highlight("a.b", "."), "a<mark>.</mark>b");
        assert.equal(highlight("Crème brûlée", "creme"), "<mark>Crème</mark> brûlée");
    });

    it("cuts the excerpt around the first hit, at whole words", function () {
        const excerpt = getExcerpt(`<p>${"wort ".repeat(100)}Ziel ${"wort ".repeat(100)}</p>`, "ziel", 60);
        assert.match(excerpt, /^… wort.*<mark>Ziel<\/mark>.*wort …$/);
        assert.ok(excerpt.length < 100);
    });

    it("reads entities and keeps blocks apart", function () {
        assert.equal(toPlainText("<p>a&amp;b</p><p>c&#228;&nbsp;d</p>"), "a&b cä d");
        assert.deepEqual(getTerms("  Ab, ab cd "), ["ab", "cd"]);
        assert.equal(fold("Ö"), "oe");
    });
});

describe("the difference of two versions", function () {
    it("keeps the lines both have", function () {
        assert.deepEqual(diffLines("a\nb\nc", "a\nx\nc").map(item => `${item.kind[0]}${item.text}`), ["sa", "rb", "ax", "sc"]);
        assert.deepEqual(diffLines("", "a").map(item => item.kind), ["added"]);
        assert.deepEqual(diffLines("same", "same").map(item => item.kind), ["same"]);
        assert.deepEqual(diffLines("a\na", "a").map(item => item.kind).sort(), ["removed", "same"]);
    });

    it("folds what did not change", function () {
        const from = Array.from({ length: 20 }, (_, index) => String(index)).join("\n");
        const lines = foldLines(diffLines(from, from.replace("10", "x")), 2);
        assert.equal(lines[0], null);
        assert.equal(lines.at(-1), null);
        assert.equal(lines.filter(Boolean).length, 6);
    });
});
