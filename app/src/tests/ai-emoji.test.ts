/**
 * the emojis in the answers of the assistant as icons of the backend. run with `npm test` after a build
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import "../scripts/core/index.js";
import { replaceEmoji } from "../scripts/ai/emoji.js";

describe("the emojis of an answer", function () {
    it("become icons, with and without the sign for the colored form", function () {
        for (const emoji of ["✅", "⚠️", "⚠", "🗑️"]) {
            const html = replaceEmoji(`<li>${emoji} Done</li>`);
            assert.match(html, /^<li><span class="ai-icon[^"]*" role="img" aria-label="[^"]+"><svg [\s\S]*<\/svg><\/span> Done<\/li>$/u);
            assert.equal(html.includes("\uFE0F"), false);
        }
    });

    it("have an icon each", function () {
        const all = "✅☑✔✓❌✖✗⚠❗❓ℹ💡📝✏🗑🔍🔎🔗🔒📄🖼🏷⭐🚀✨🎉";
        assert.equal(replaceEmoji(all).match(/<svg /g)?.length, [...all].length);
    });

    it("stay in code, in attributes and where there is no icon", function () {
        for (const html of ["<pre><code>a ✅</code></pre>", "<a title=\"✅\">x</a>", "<p>🦊 Fox</p>"]) {
            assert.equal(replaceEmoji(html), html);
        }
        assert.match(replaceEmoji("<code>✅</code> ✅"), /^<code>✅<\/code> <span/);
    });
});
