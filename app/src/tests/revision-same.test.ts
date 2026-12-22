/**
 * when two states of an item are the same version - see hook/revision/shared.ts. run with `npm test` after a build
 * (`node --test` on the compiled files)
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";

// the hooks import each other - loaded through core first, as hubsome does on boot
import "../scripts/core/index.js";
import { isSameRevision } from "../scripts/hook/revision/shared.js";

describe("revision: the same version", function () {
    it("does not depend on the order of the keys, on any level - jsonb keeps them in an order of its own", function () {
        const written = { name: "Basil", tag: [{ uuid: "a", data: { amount: 2, unit: "g" } }], json: { b: 1, a: [{ y: 1, x: 2 }] } };
        const stored = { json: { a: [{ x: 2, y: 1 }], b: 1 }, tag: [{ data: { unit: "g", amount: 2 }, uuid: "a" }], name: "Basil" };
        assert.equal(isSameRevision(written, stored), true);
    });

    it("keeps the order of a list", function () {
        assert.equal(isSameRevision({ tag: ["a", "b"] }, { tag: ["b", "a"] }), false);
    });

    it("counts switching an item on or off alone as no change", function () {
        assert.equal(isSameRevision({ title: "A", published: true }, { title: "A", published: false }), true);
        assert.equal(isSameRevision({ title: "A" }, { title: "B" }), false);
    });
});
