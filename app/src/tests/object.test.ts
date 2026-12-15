/**
 * the helpers for objects of shared/object.ts: whether an object fits a blueprint (e.g. a stored user config or setting
 * against its defaults), dropping `undefined` values and laying a change over a stored object.
 * run with `npm test` after a build (`node --test` on the compiled files)
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { compareRecursive, mergeDeep, stripUndefined } from "../scripts/shared/object.js";

describe("compare with a blueprint", function () {
    const blueprint = { locale: "en", sidebar: { open: true, width: 200 }, pinned: ["page"] };

    it("matches an object with the same keys and types", function () {
        assert.equal(compareRecursive(blueprint, { locale: "de", sidebar: { open: false, width: 320 }, pinned: [] }), true);
    });

    it("matches an object with keys the blueprint does not have", function () {
        assert.equal(compareRecursive(blueprint, { ...blueprint, theme: "dark" }), true);
    });

    it("does not match an object that misses a key of the blueprint", function () {
        assert.equal(compareRecursive(blueprint, { locale: "en", pinned: [] }), false);
    });

    it("does not match a value of another type at the top level", function () {
        assert.equal(compareRecursive(blueprint, { ...blueprint, locale: 1 }), false);
    });

    it("does not match something that is no object", function () {
        assert.equal(compareRecursive(blueprint, "config" as never), false);
    });

    it("matches anything against a blueprint that is no object", function () {
        assert.equal(compareRecursive("x" as never, { a: 1 }), true);
    });

    it("does not match a nested value of another type", function () {
        assert.equal(compareRecursive(blueprint, { ...blueprint, sidebar: { open: "yes", width: 200 } }), false);
        assert.equal(compareRecursive(blueprint, { ...blueprint, sidebar: { open: true } }), false);
        assert.equal(compareRecursive(blueprint, { ...blueprint, sidebar: null }), false);
    });
});

describe("strip undefined", function () {
    it("removes the keys with an undefined value, also nested and within lists", function () {
        const input = { a: 1, b: undefined, c: { d: undefined, e: null, f: [{ g: undefined, h: 2 }] } };
        assert.deepEqual(stripUndefined(input), { a: 1, c: { e: null, f: [{ h: 2 }] } });
        assert.equal("b" in input, false);
    });

    it("keeps null, false, 0 and empty strings", function () {
        assert.deepEqual(stripUndefined({ a: null, b: false, c: 0, d: "" }), { a: null, b: false, c: 0, d: "" });
    });

    it("gives values that are no objects back as they are", function () {
        assert.equal(stripUndefined(5), 5);
        assert.equal(stripUndefined(null), null);
        assert.equal(stripUndefined(undefined), undefined);
    });
});

describe("merge deep", function () {
    it("lays the change over the stored object, nested objects too", function () {
        const base = { name: "shop", mail: { from: "a@example.com", reply: "b@example.com" }, tags: ["x"] };
        assert.deepEqual(mergeDeep(base, { mail: { reply: "c@example.com" }, active: true }), {
            name: "shop",
            mail: { from: "a@example.com", reply: "c@example.com" },
            tags: ["x"],
            active: true
        });
    });

    it("replaces lists instead of merging them", function () {
        assert.deepEqual(mergeDeep({ tags: ["a", "b"] }, { tags: ["c"] }), { tags: ["c"] });
    });

    it("does not change the stored object", function () {
        const base = { mail: { from: "a" } };
        mergeDeep(base, { mail: { from: "b" } });
        assert.deepEqual(base, { mail: { from: "a" } });
    });

    it("keeps a stored value the change leaves undefined, and takes null", function () {
        assert.deepEqual(mergeDeep({ a: 1, b: 2 }, { a: undefined, b: null }), { a: 1, b: null });
    });

    it("takes the change when either side is no object", function () {
        assert.equal(mergeDeep({ a: 1 }, "text"), "text");
        assert.deepEqual(mergeDeep("text", { a: 1 }), { a: 1 });
        assert.deepEqual(mergeDeep(null, { a: 1 }), { a: 1 });
        assert.deepEqual(mergeDeep({ a: 1 }, undefined), { a: 1 });
    });
});
