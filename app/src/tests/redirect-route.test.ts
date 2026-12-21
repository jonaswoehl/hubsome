/**
 * the redirects of the website (see scripts/route/redirect.ts): what is stored, which request is redirected where, and
 * the automatic redirects of an address that changed. run with `npm test` after a build
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import type { RouterRoute, SettingCoreRouter } from "@src/types/index.js";

import {
    addAutomaticRedirect,
    matchRedirect,
    normalizeRedirectSource,
    normalizeRedirectTarget,
    normalizeRouter,
    removeShadowedRedirect
} from "../scripts/route/redirect.js";

const locales = ["de", "en"];
const isLocale = (segment: string) => locales.includes(segment);

function router(routes: Partial<RouterRoute>[], override: Partial<SettingCoreRouter> = {}): SettingCoreRouter {
    return {
        active: true,
        automatic: { active: true, http_status: 301 },
        routes: routes.map(route => ({ http_status: 301, active: true, ...route }) as RouterRoute),
        ...override
    };
}

function get(value: SettingCoreRouter, path: string, method = "GET", query: string | null = null) {
    return matchRedirect(value, { method, path, query }, isLocale);
}

describe("the start and the target of a redirect", function () {
    it("takes a path of the website, without a trailing slash", function () {
        assert.equal(normalizeRedirectSource(" /old-page/ "), "/old-page");
        assert.equal(normalizeRedirectSource("/"), "/");
        assert.equal(normalizeRedirectSource("/a b"), "/a%20b");
    });

    it("refuses what is no path of the website", function () {
        for (const value of ["old-page", "//evil.example", "/\\evil.example", "https://other.example/x", "/page?x=1", "/page#a", "", null]) {
            assert.throws(() => normalizeRedirectSource(value), { code: 422 }, String(value));
        }
    });

    it("refuses a start below the api, the mcp server or the backend", function () {
        assert.throws(() => normalizeRedirectSource("/api/page"), { reason: "redirect_source_reserved" });
        assert.throws(() => normalizeRedirectSource("/mcp"), { reason: "redirect_source_reserved" });
        assert.throws(() => normalizeRedirectSource("/@hubsome/page", "@hubsome"), { reason: "redirect_source_reserved" });
        assert.equal(normalizeRedirectSource("/apiary"), "/apiary");
    });

    it("leads to a path, with query and anchor, or to another website", function () {
        assert.equal(normalizeRedirectTarget("/new-page?a=1#top"), "/new-page?a=1#top");
        assert.equal(normalizeRedirectTarget("https://other.example/path"), "https://other.example/path");
        assert.equal(normalizeRedirectTarget("HTTP://other.example"), "http://other.example/");
    });

    it("leads nowhere else", function () {
        for (const value of ["javascript:alert(1)", "mailto:a@example.com", "//evil.example", "new-page", "https://", ""]) {
            assert.throws(() => normalizeRedirectTarget(value), { code: 422 }, value);
        }
    });
});

describe("the redirects as they are stored", function () {
    it("keeps the status a number, one of 301, 302, 307 and 308", function () {
        const stored = normalizeRouter(router([{ url_source: "/a", url_target: "/b", http_status: "308" as unknown as 308 }]));
        assert.equal(stored.routes?.[0]?.http_status, 308);
        assert.throws(() => normalizeRouter(router([{ url_source: "/a", url_target: "/b", http_status: 303 as 301 }])), { reason: "redirect_status_invalid" });
        assert.throws(() => normalizeRouter(router([], { automatic: { active: true, http_status: 200 as 301 } })), { reason: "redirect_status_invalid" });
    });

    it("refuses two redirects at the same path", function () {
        assert.throws(() => normalizeRouter(router([
            { url_source: "/a", url_target: "/b" },
            { url_source: "/A/", url_target: "/c" }
        ])), { reason: "redirect_duplicate" });
    });

    it("refuses redirects that lead in a circle - but not to another website", function () {
        assert.throws(() => normalizeRouter(router([{ url_source: "/a", url_target: "/a/" }])), { reason: "redirect_loop" });
        assert.throws(() => normalizeRouter(router([
            { url_source: "/a", url_target: "/b" },
            { url_source: "/b", url_target: "/c" },
            { url_source: "/c", url_target: "/a?x=1" }
        ])), { reason: "redirect_loop" });
        // an inactive one breaks the circle
        assert.doesNotThrow(() => normalizeRouter(router([
            { url_source: "/a", url_target: "/b" },
            { url_source: "/b", url_target: "/a", active: false }
        ])));
        assert.doesNotThrow(() => normalizeRouter(router([{ url_source: "/a", url_target: "https://other.example/a" }])));
    });

    it("keeps an automatic redirect with its item", function () {
        const stored = normalizeRouter(router([{ url_source: "/a", url_target: "/b", automatic: true, resource: "page", resource_uuid: "p1" }]));
        assert.equal(stored.routes?.[0]?.automatic, true);
        assert.equal(stored.routes?.[0]?.resource_uuid, "p1");
        assert.equal(normalizeRouter(router([])).routes, null);
    });
});

describe("following a redirect", function () {
    const value = router([
        { url_source: "/old", url_target: "/new" },
        { url_source: "/shop", url_target: "https://shop.example/", http_status: 302 },
        { url_source: "/form", url_target: "/form-new", http_status: 308 },
        { url_source: "/off", url_target: "/new", active: false }
    ]);

    it("leads from the path to the target, with its status", function () {
        assert.deepEqual(get(value, "/old"), { location: "/new", status: 301 });
        assert.deepEqual(get(value, "/OLD/"), { location: "/new", status: 301 });
        assert.deepEqual(get(value, "/shop"), { location: "https://shop.example/", status: 302 });
        assert.equal(get(value, "/off"), null);
        assert.equal(get(value, "/other"), null);
    });

    it("hands the query on to a target without one", function () {
        assert.deepEqual(get(value, "/old", "GET", "utm=1"), { location: "/new?utm=1", status: 301 });
        const withQuery = router([{ url_source: "/a", url_target: "/b?x=1#top" }]);
        assert.deepEqual(get(withQuery, "/a", "GET", "utm=1"), { location: "/b?x=1#top", status: 301 });
    });

    it("redirects a form sent with 307 and 308 only", function () {
        assert.equal(get(value, "/old", "POST"), null);
        assert.deepEqual(get(value, "/form", "POST"), { location: "/form-new", status: 308 });
    });

    it("applies to the path in every language, and keeps the language", function () {
        assert.deepEqual(get(value, "/de/old"), { location: "/de/new", status: 301 });
        assert.deepEqual(get(value, "/en/shop"), { location: "https://shop.example/", status: 302 });
        const toLanguage = router([{ url_source: "/start", url_target: "/en/home" }]);
        assert.deepEqual(get(toLanguage, "/de/start"), { location: "/en/home", status: 301 });
    });

    it("follows none while the redirects are off", function () {
        assert.equal(get({ ...value, active: false }, "/old"), null);
    });
});

describe("automatic redirects", function () {
    const change = { from: "/a", to: "/b", resource: "page", resource_uuid: "p1" };
    const now = new Date("2026-12-21T10:00:00Z");

    it("lead from the old address to the new one, with the status of the setting", function () {
        const result = addAutomaticRedirect(router([], { automatic: { active: true, http_status: 308 } }), change, now);
        assert.deepEqual(result?.routes, [{
            url_source: "/a", url_target: "/b", http_status: 308, active: true, automatic: true,
            resource: "page", resource_uuid: "p1", created_at: now.toISOString()
        }]);
    });

    it("lead the older ones to the new address, and give the new address back", function () {
        let value: SettingCoreRouter = router([]);
        value = addAutomaticRedirect(value, change, now)!;
        value = addAutomaticRedirect(value, { ...change, from: "/b", to: "/c" }, now)!;
        assert.deepEqual(value.routes?.map(route => [route.url_source, route.url_target]), [["/a", "/c"], ["/b", "/c"]]);
        // renamed back: the item lives at /a again
        value = addAutomaticRedirect(value, { ...change, from: "/c", to: "/a" }, now)!;
        assert.deepEqual(value.routes?.map(route => [route.url_source, route.url_target]), [["/b", "/a"], ["/c", "/a"]]);
        assert.doesNotThrow(() => normalizeRouter(value));
    });

    it("leave a redirect set in the backend as it is", function () {
        const value = router([{ url_source: "/a", url_target: "/elsewhere" }]);
        const result = addAutomaticRedirect(value, change, now);
        assert.deepEqual(result?.routes?.map(route => [route.url_source, route.url_target, route.automatic ?? false]), [["/a", "/elsewhere", false]]);
    });

    it("change nothing for the same address", function () {
        assert.equal(addAutomaticRedirect(router([]), { ...change, to: "/a/" }, now), null);
    });

    it("are removed where an item lives now", function () {
        const value = router([
            { url_source: "/a", url_target: "/b", automatic: true },
            { url_source: "/x", url_target: "/y" }
        ]);
        assert.deepEqual(removeShadowedRedirect(value, new Set(["/a", "/x"]))?.routes?.map(route => route.url_source), ["/x"]);
        assert.equal(removeShadowedRedirect(value, new Set(["/z"])), null);
    });
});
