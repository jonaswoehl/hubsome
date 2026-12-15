/**
 * the slugs of pages, posts and the items with an address - see shared/slug.ts (`validate`, `getCopy`).
 * run with `npm test` after a build (`node --test` on the compiled files)
 */
import { beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";

import { getCopy, validate } from "../scripts/shared/slug.js";
import { aliasMap, siteMap } from "../routes/frontend/site.js";
import { resetCache, seedCache, setting } from "./support/cache.js";

beforeEach(function () {
    resetCache();
    siteMap.clear();
    aliasMap.clear();
    seedCache({ setting: setting({ core: { link: { backend: { namespace: "admin" } } } }) });
});

describe("slug validate", function () {
    it("takes a free slug", function () {
        assert.equal(validate("about-us"), true);
        assert.equal(validate("2025"), true);
        assert.equal(validate("Café"), true);
    });

    it("refuses an empty slug", function () {
        assert.throws(() => validate(""), /invalid empty value/);
        assert.throws(() => validate(null as any), /invalid empty value/);
    });

    it("refuses whitespace, comma, underscore, slash, dot and umlauts", function () {
        for (const slug of ["about us", "a\tb", "a,b", "about_us", "a/b", "index.html", "über", "straße", "ÄÖÜ"]) {
            assert.throws(() => validate(slug), /invalid character/, slug);
        }
    });

    it("refuses the reserved slugs and the namespace of the backend", function () {
        for (const slug of ["download", "passkey", "password-reset", "signin", "signout", "signup", "share", "index", "assets", "media", "api", "mcp", "@hubsome", "payment-webhook", "admin"]) {
            assert.throws(() => validate(slug), /reserved/, slug);
        }
    });

    it("takes a reserved or taken slug on the whitelist", function () {
        siteMap.set("about-us", { _resource: "page" } as any);
        assert.equal(validate("index", ["index"]), true);
        assert.equal(validate("about-us", ["about-us"]), true);
        // the whitelist does not lift the rules for characters
        assert.throws(() => validate("about_us", ["about_us"]), /invalid character/);
    });

    it("refuses a slug of a page, post or item", function () {
        siteMap.set("about-us", { _resource: "page" } as any);
        aliasMap.set("pasta", "recipe");
        assert.throws(() => validate("about-us"), (error) => error === "page with slug 'about-us' already exists");
        assert.throws(() => validate("pasta"), (error) => error === "slug 'pasta' already used by resource 'recipe'");
        assert.equal(validate("about"), true);
    });

    it("refuses a slug of more than 50 characters", function () {
        assert.equal(validate("a".repeat(50)), true);
        assert.throws(() => validate("a".repeat(51)));
    });
});

describe("slug getCopy", function () {
    it("appends -copy to a free slug", function () {
        assert.equal(getCopy("about-us"), "about-us-copy");
    });

    it("counts up while a copy is taken", function () {
        siteMap.set("about-us-copy", { _resource: "page" } as any);
        aliasMap.set("about-us-copy-2", "recipe");
        assert.equal(getCopy("about-us"), "about-us-copy-3");
    });

    it("skips what is reserved", function () {
        // `share-copy` is free, a copy of the namespace as well
        assert.equal(getCopy("share"), "share-copy");
        assert.equal(getCopy("admin"), "admin-copy");
    });

    it("keeps the copy within 50 characters", function () {
        const copy = getCopy("a".repeat(50));
        assert.ok(copy.length <= 50, `${copy.length} characters`);
        assert.ok(copy.endsWith("-copy"));
    });
});
