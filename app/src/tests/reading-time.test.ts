/**
 * the helper readingTime: the minutes to read a text or html, its markup and handlebars expressions left out.
 * run with `npm test` after a build (`node --test` on the compiled files)
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import readingTime from "../scripts/helper/reading-time.js";

/**
 * a text of a number of words
 */
function createText(count: number): string {
    return Array.from({ length: count }, (_, index) => `wort${index}`).join(" ");
}

/**
 * the options handlebars passes to the helper, with its hash
 */
function createOptions(hash: Record<string, unknown> = {}): never {
    return { hash } as never;
}

describe("readingTime", () => {
    it("rounds the minutes up, at 200 words a minute", () => {
        assert.equal(readingTime(createText(200), createOptions()), 1);
        assert.equal(readingTime(createText(201), createOptions()), 2);
        assert.equal(readingTime(createText(1000), createOptions()), 5);
    });

    it("is at least 1 for a text with a word", () => {
        assert.equal(readingTime("Hallo", createOptions()), 1);
    });

    it("is null for an empty text and a value that is no text", () => {
        assert.equal(readingTime("", createOptions()), null);
        assert.equal(readingTime("<p> </p>", createOptions()), null);
        assert.equal(readingTime(null, createOptions()), null);
        assert.equal(readingTime(42, createOptions()), null);
    });

    it("counts the words of the html only, not its markup and handlebars expressions", () => {
        const html = `<h2 class="title">Eins zwei</h2><p>drei<br>vier {{localize "fünf sechs sieben"}}</p><script>const a = 1;</script>`;
        assert.equal(readingTime(html, createOptions({ words_per_minute: 4 })), 1);
        assert.equal(readingTime(html, createOptions({ words_per_minute: 3 })), 2);
    });

    it("reads with the words per minute of the option, the default for an invalid one", () => {
        assert.equal(readingTime(createText(300), createOptions({ words_per_minute: 100 })), 3);
        assert.equal(readingTime(createText(300), createOptions({ words_per_minute: 0 })), 2);
        assert.equal(readingTime(createText(300), createOptions({ words_per_minute: "viele" })), 2);
    });
});
