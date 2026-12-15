/**
 * the query language of `foreach`, `filter`, `get` and the option `filter` of `media` - see shared/filter.ts.
 * run with `npm test` after a build (`node --test` on the compiled files)
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { filterByQuery } from "../scripts/shared/filter.js";

const item = [
    { uuid: "a", name: "Alpha", url: "https://a.example", count: 5, published: true, time: "10:30", tag: [{ code: "x" }], meta: { level: 1 } },
    { uuid: "b", name: "Beta", url: "http://b.example", count: 10, published: false, time: "11:00", tag: [{ code: "y" }], meta: { level: 2 } },
    { uuid: "c", name: "Gamma, Delta", url: null, count: "7", published: true, time: null, tag: [], meta: { level: 3 } }
];

/** the uuids of what a query leaves - a copy each time, as the filter works on the list it is given */
function query(text: string): string[] | null {
    return filterByQuery<{ uuid: string }>(structuredClone(item), text)?.map((entry) => entry.uuid) ?? null;
}

describe("filterByQuery", function () {
    it("compares loosely with :, strictly with ::", function () {
        assert.deepEqual(query("count:7"), ["c"]);
        // the value of the query is a string - strictly equal only to a string
        assert.deepEqual(query("count::7"), ["c"]);
        assert.deepEqual(query("count::5"), null);
        assert.deepEqual(query("name::Beta"), ["b"]);
    });

    it("negates with !: and !::", function () {
        assert.deepEqual(query("name!:Alpha"), ["b", "c"]);
        assert.deepEqual(query("count!::7"), ["a", "b"]);
    });

    it("compares with <, <:, > and >:", function () {
        assert.deepEqual(query("count>:7"), ["b", "c"]);
        assert.deepEqual(query("count>7"), ["b"]);
        assert.deepEqual(query("count<7"), ["a"]);
        assert.deepEqual(query("count<:7"), ["a", "c"]);
    });

    it("turns true, false and null into their values", function () {
        assert.deepEqual(query("published:true"), ["a", "c"]);
        assert.deepEqual(query("published:false"), ["b"]);
        assert.deepEqual(query("url:null"), ["c"]);
    });

    it("matches a regular expression with :REGEX:", function () {
        assert.deepEqual(query("name:REGEX:^(Alpha|Beta)$"), ["a", "b"]);
        assert.deepEqual(query("url:REGEX:^https://"), ["a"]);
    });

    it("keeps a value that holds an operand itself", function () {
        assert.deepEqual(query("url:https://a.example"), ["a"]);
        assert.deepEqual(query("time:10:30"), ["a"]);
        assert.deepEqual(query("url!:http://b.example"), ["a", "c"]);
        assert.deepEqual(query("name:a<b"), null);
    });

    it("keeps a comma in a value, splits at a comma before the next key", function () {
        assert.deepEqual(query("name:Gamma, Delta"), ["c"]);
        assert.deepEqual(query("published:true,count:5"), ["a"]);
        assert.deepEqual(query("published:true, count:7"), ["c"]);
    });

    it("converts the key and the value with TYPE_INT and TYPE_DATE", function () {
        assert.deepEqual(query("TYPE_INT(count)>TYPE_INT(6)"), ["b", "c"]);
        const dated = [
            { uuid: "old", created_at: "2024-01-01T00:00:00.000Z" },
            { uuid: "new", created_at: "2025-06-01T00:00:00.000Z" }
        ];
        assert.deepEqual(
            filterByQuery<{ uuid: string }>(dated, "TYPE_DATE(created_at)>TYPE_DATE(2025-01-01T10:00)")?.map((entry) => entry.uuid),
            ["new"]
        );
    });

    it("reads a nested property with a dot", function () {
        assert.deepEqual(query("meta.level:2"), ["b"]);
        assert.deepEqual(query("meta.missing:2"), null);
    });

    it("finds an item of a list with SOME", function () {
        assert.deepEqual(query("SOME(tag.code:y)"), ["b"]);
    });

    it("answers null when nothing is left", function () {
        assert.equal(query("name:Omega"), null);
    });

    it("throws without an operand and without a query", function () {
        assert.throws(() => filterByQuery(structuredClone(item), "name"));
        assert.throws(() => filterByQuery(structuredClone(item), ""));
    });
});
