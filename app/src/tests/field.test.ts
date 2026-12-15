/**
 * the custom fields of shared/field.ts: which ids are taken by the columns every item has, and the values a copy of an
 * item takes over (e.g. for the duplicate listeners).
 * run with `npm test` after a build (`node --test` on the compiled files)
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { getCopyValues, isReserved } from "../scripts/shared/field.js";

describe("reserved field ids", function () {
    it("reserves the columns every item has", function () {
        for (const name of ["id", "uuid", "code", "config", "data", "created_by", "updated_by", "_resource"]) {
            assert.equal(isReserved(name), true, name);
        }
    });

    it("leaves every other id free", function () {
        for (const name of ["title", "price", "uuid_external", "Code"]) {
            assert.equal(isReserved(name), false, name);
        }
    });

    it("reserves the time an item was created and changed", function () {
        assert.equal(isReserved("created_at"), true);
        assert.equal(isReserved("updated_at"), true);
    });

    it("reserves field, which holds the definitions of the fields on an item", function () {
        assert.equal(isReserved("field"), true);
    });
});

describe("values of a copy", function () {
    it("takes over the values of the fields", function () {
        assert.deepEqual(
            getCopyValues({ field: [{ code: "subtitle" }, { code: "price", type: "number" }], subtitle: "hello", price: 0 }),
            [{ code: "subtitle", value: "hello" }, { code: "price", value: 0 }]
        );
    });

    it("leaves out unique fields, empty values and fields the item does not hold", function () {
        assert.deepEqual(
            getCopyValues({
                field: [{ code: "sku", unique: true }, { code: "note" }, { code: "empty" }, { code: "missing" }, { code: "kept" }],
                sku: "A-1",
                note: null,
                empty: undefined,
                kept: false
            }),
            [{ code: "kept", value: false }]
        );
    });

    it("writes a relation to one item back as its uuid", function () {
        assert.deepEqual(
            getCopyValues({ field: [{ code: "author", type: "select" }], author: { uuid: "u-1", name: "Ada" } }),
            [{ code: "author", value: "u-1" }]
        );
        assert.equal(getCopyValues({ field: [{ code: "author", type: "select" }], author: { name: "Ada" } }), null);
        assert.deepEqual(
            getCopyValues({ field: [{ code: "author", type: "select" }], author: "u-2" }),
            [{ code: "author", value: "u-2" }]
        );
    });

    it("passes a relation to many items on as it is", function () {
        const value = [{ uuid: "a" }, { uuid: "b" }];
        assert.deepEqual(getCopyValues({ field: [{ code: "related", type: "multiselect" }], related: value }), [{ code: "related", value }]);
    });

    it("gives null for an item without fields or values", function () {
        assert.equal(getCopyValues({}), null);
        assert.equal(getCopyValues({ field: null }), null);
        assert.equal(getCopyValues({ field: [] }), null);
        assert.equal(getCopyValues({ field: [{ code: "note" }], note: null }), null);
    });
});
