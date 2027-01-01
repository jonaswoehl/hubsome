/**
 * the partials made in the backend in the language of the page that shows them (scripts/core/engine). run with
 * `npm test` after a build
 */
import { beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";

import core from "../scripts/core/index.js";
import { createPartialLocale, Engine, extension } from "../scripts/core/engine/index.js";
import { toEditorPartial } from "../scripts/editor/card-partial.js";
import { resetCache, seedCache, setting } from "./support/cache.js";

const template = { uuid: "uuid-note", type: "partial", kind: "site", code: "note", html: "<p>Hallo {{name}}</p>" };
const translation = (en: string | null) => ({ uuid: "locale-1", resource: "template", resource_uuid: template.uuid, resource_property: "html", de: "Hallo", en, vi: null });
let engine: Engine;

/**
 * a page with the card "partial" in a language
 */
async function render(locale: string | null, data: Record<string, unknown> = {}): Promise<string> {
    return await engine.renderString(toEditorPartial(template.uuid), { name: "Ada", connection: { request: { locale } } }, { data });
}

async function translate(en: string | null): Promise<void> {
    seedCache({ locale: [translation(en)] });
    await core.cache.core.buildLocaleCache();
}

describe("a partial made in the backend", function () {
    beforeEach(async function () {
        resetCache();
        seedCache({
            setting: setting({ core: { language: { method: "parameter", available: [{ locale: "de" }, { locale: "en" }, { locale: "vi" }] } } }),
            template: [template]
        });
        await translate("Hello");
        engine = new Engine({ extension });
        engine.registerPartial(template.code, template.html, null, null, createPartialLocale(template.uuid));
    });

    it("is shown in the language of the page", async function () {
        assert.equal(await render("de"), "<p>Hallo Ada</p>");
        assert.equal(await render("en"), "<p>Hello Ada</p>");
    });

    it("stays in the default language without a translation, a language or one that is offered", async function () {
        assert.equal(await render("vi"), "<p>Hallo Ada</p>");
        assert.equal(await render(null), "<p>Hallo Ada</p>");
        assert.equal(await render("fr"), "<p>Hallo Ada</p>");
    });

    it("follows a translation that is changed, without being registered again", async function () {
        assert.equal(await render("en"), "<p>Hello Ada</p>");
        await translate("Hi");
        assert.equal(await render("en"), "<p>Hi Ada</p>");
    });

    it("is translated within another partial as well", async function () {
        engine.registerPartial("box", "<div>{{> note}}</div>");
        assert.equal(await engine.renderString("{{> box}}", { name: "Ada", connection: { request: { locale: "en" } } }), "<div><p>Hello Ada</p></div>");
    });

    it("gives way to the draft of a preview", async function () {
        assert.equal(await render("en", { partials: { note: { html: "<p>Entwurf</p>" } } }), "<p>Entwurf</p>");
    });
});
