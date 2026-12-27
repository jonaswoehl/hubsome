/**
 * the language of a request of the website (scripts/locale/request.ts), also of the preview of the content in the
 * backend. run with `npm test` after a build (`node --test` on the compiled files)
 */
import { afterEach, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";

// the modules load each other through the core, which has to come first
import "../scripts/core/index.js";
import { cache } from "../scripts/core/cache/core.js";
import { getCurrent } from "../scripts/locale/request.js";
import { previewQueryName } from "../scripts/shared/preview.js";
import type { HTTPRequest, HTTPResponse } from "@src/types/index.js";

const preview = { [previewQueryName.content]: "1" };

/**
 * the language of a request to a path, the one its session has afterwards and the address it is redirected to
 */
function request(path: string, option: { query?: Record<string, string>; session?: string; browser?: string; cookie?: string } = {}) {
    const req = {
        params: { path: path.split("/").filter(Boolean) },
        path,
        query: option.query ?? {},
        headers: { "accept-language": option.browser, cookie: option.cookie },
        session: { locale: option.session }
    } as unknown as HTTPRequest;
    let redirect: string | null = null;
    const res = { redirect: (url: string) => { redirect = url; } } as unknown as HTTPResponse;
    const locale = getCurrent(req, res) ?? null;
    return { locale, session: req.session.locale ?? null, redirect };
}

/**
 * a website in english (its default) and german, with the method that tells the language of a request
 */
function offer(method: "session" | "parameter") {
    const country = [{ locale: "en" }, { locale: "de" }];
    cache.set("country", country);
    cache.set("setting", { core: { language: { available: country, method } } });
}

describe("the language of a request without languages in the addresses", () => {
    beforeEach(() => offer("session"));
    afterEach(() => cache.clear());

    it("is the one of the cookie, the session, the browser, else the default - kept in the session", () => {
        assert.deepEqual(request("/about", { browser: "de-DE", session: "en", cookie: "locale=de" }), { locale: "de", session: "de", redirect: null });
        assert.deepEqual(request("/about", { browser: "en", session: "de" }), { locale: "de", session: "de", redirect: null });
        assert.deepEqual(request("/about", { browser: "de-DE" }), { locale: "de", session: "de", redirect: null });
        assert.deepEqual(request("/about", { browser: "ja" }), { locale: "en", session: "en", redirect: null });
    });
    it("is the default for the preview of the content, the session keeps its own", () => {
        assert.deepEqual(request("/about", { query: preview, browser: "de-DE", session: "de", cookie: "locale=de" }), { locale: "en", session: "de", redirect: null });
        assert.deepEqual(request("/about", { query: preview, browser: "de-DE" }), { locale: "en", session: null, redirect: null });
    });
    it("is the one chosen in the preview of the content", () => {
        assert.deepEqual(request("/about", { query: { ...preview, locale: "de" } }), { locale: "de", session: "de", redirect: null });
    });
    it("stays the one of the visitor in the preview of the theme", () => {
        assert.equal(request("/about", { query: { [previewQueryName.theme]: "1" }, session: "de" }).locale, "de");
    });
});

describe("the language of a request with languages in the addresses", () => {
    beforeEach(() => offer("parameter"));
    afterEach(() => cache.clear());

    it("is the one of the address, also in the preview of the content", () => {
        assert.equal(request("/de/about", { query: preview }).locale, "de");
    });
    it("is added to an address without one - the default for the preview of the content", () => {
        assert.equal(request("/about", { session: "de" }).redirect, "/de/about");
        assert.equal(request("/about", { query: preview, session: "de" }).redirect, "/en/about?%40hubsome-content-preview=1");
    });
});
