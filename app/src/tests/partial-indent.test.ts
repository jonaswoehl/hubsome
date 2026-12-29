/**
 * the lines of a value stay as they are in a partial that is indented in its view (scripts/core/engine/engine). run with
 * `npm test` after a build (`node --test` on the compiled files)
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";

// the engine only loads after the core (circular imports)
import "../scripts/core/index.js";
import { Engine } from "../scripts/core/engine/index.js";

const value = "one\n  two\nthree";
const expected = `<textarea>${value}</textarea>`;

describe("a value of several lines in an indented partial", () => {
    it("keeps its lines in an inline partial", async () => {
        const engine = new Engine();
        const html = await engine.renderString(
            "<div>\n    {{#if value}}\n        {{> field}}\n    {{/if}}\n</div>\n{{#*inline \"field\"}}\n<textarea>{{value}}</textarea>\n{{/inline}}",
            { value }
        );
        assert.ok(html.includes(expected), html);
    });

    it("keeps its lines in a registered partial within another one", async () => {
        const engine = new Engine();
        engine.registerPartial("field", "<textarea>{{value}}</textarea>");
        engine.registerPartial("form", "<form>\n    {{> field}}\n</form>");
        const html = await engine.renderString("<div>\n    {{> form}}\n</div>", { value });
        assert.ok(html.includes(expected), html);
    });
});
