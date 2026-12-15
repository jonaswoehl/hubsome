/**
 * the option `sort` of `foreach` and `paginate` and the helper `sort` - see shared/sort.ts.
 * run with `npm test` after a build (`node --test` on the compiled files)
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";

// shared/sort.ts reaches the helpers through helper/index.js, which only loads after the core (circular imports)
import "../scripts/core/index.js";
import { sortByDate, sortByQuery } from "../scripts/shared/sort.js";

const item = [
    { uuid: "a", title: "Banana", count: 5, meta: { level: 2 } },
    { uuid: "b", title: "apple", count: null, meta: { level: 1 } },
    { uuid: "c", title: "Cherry", count: 10, meta: { level: null } },
    { uuid: "d", title: "Apple", count: 5, meta: {} },
    { uuid: "e", title: "Date", meta: { level: 3 } }
];

function uuid(list: any[]): string[] {
    return list.map((entry) => entry.uuid);
}

describe("sortByQuery", function () {
    it("sorts ascending and descending by a property", function () {
        assert.deepEqual(uuid(sortByQuery(item, "count:ascending")), ["a", "d", "c", "b", "e"]);
        assert.deepEqual(uuid(sortByQuery(item, "count:descending")), ["c", "a", "d", "b", "e"]);
    });

    it("puts items without a value last in both directions", function () {
        assert.deepEqual(uuid(sortByQuery(item, "count:ascending")).slice(-2), ["b", "e"]);
        assert.deepEqual(uuid(sortByQuery(item, "count:descending")).slice(-2), ["b", "e"]);
        assert.deepEqual(uuid(sortByQuery(item, "meta.level:ascending")), ["b", "a", "e", "c", "d"]);
        assert.deepEqual(uuid(sortByQuery(item, "meta.level:descending")), ["e", "a", "b", "c", "d"]);
    });

    it("keeps items with the same value in their order", function () {
        const same = Array.from({ length: 20 }, (_, index) => ({ uuid: String(index), group: index % 2 }));
        const ascending = sortByQuery(same, "group:ascending");
        assert.deepEqual(uuid(ascending), [...same.filter((entry) => entry.group === 0), ...same.filter((entry) => entry.group === 1)].map((entry) => entry.uuid));
        const descending = sortByQuery(same, "group:descending");
        assert.deepEqual(uuid(descending), [...same.filter((entry) => entry.group === 1), ...same.filter((entry) => entry.group === 0)].map((entry) => entry.uuid));
    });

    it("compares strings by their code points - upper case before lower case", function () {
        assert.deepEqual(uuid(sortByQuery(item, "title:ascending")), ["d", "a", "c", "e", "b"]);
    });

    it("compares numbers as numbers and strings of digits as strings", function () {
        const numbers = [{ uuid: "9", value: 9 }, { uuid: "10", value: 10 }, { uuid: "2", value: 2 }];
        assert.deepEqual(uuid(sortByQuery(numbers, "value:ascending")), ["2", "9", "10"]);
        const strings = [{ uuid: "9", value: "9" }, { uuid: "10", value: "10" }, { uuid: "2", value: "2" }];
        assert.deepEqual(uuid(sortByQuery(strings, "value:ascending")), ["10", "2", "9"]);
        // a number against a string of digits compares as numbers
        const mixed = [{ uuid: "9", value: 9 }, { uuid: "10", value: "10" }];
        assert.deepEqual(uuid(sortByQuery(mixed, "value:ascending")), ["9", "10"]);
    });

    it("sorts dates", function () {
        const dated = [
            { uuid: "new", created_at: new Date("2025-03-01") },
            { uuid: "old", created_at: new Date("2024-01-01") },
            { uuid: "none", created_at: null }
        ];
        assert.deepEqual(uuid(sortByQuery(dated, "created_at:ascending")), ["old", "new", "none"]);
        assert.deepEqual(uuid(sortByQuery(dated, "created_at:descending")), ["new", "old", "none"]);
    });

    it("returns a copy and leaves the list as it was", function () {
        const list = [{ uuid: "b", n: 2 }, { uuid: "a", n: 1 }];
        const sorted = sortByQuery(list, "n:ascending");
        assert.notEqual(sorted, list);
        assert.deepEqual(uuid(list), ["b", "a"]);
    });

    it("without a method sorts the values themselves descending", function () {
        assert.deepEqual(sortByQuery([1, 3, 2], "anything"), [3, 2, 1]);
    });

    it("refuses a query without key or method and an unknown method", function () {
        assert.throws(() => sortByQuery(item, "count:"), /can not detect sort key/);
        assert.throws(() => sortByQuery(item, ":ascending"), /can not detect sort key/);
        assert.throws(() => sortByQuery(item, "count:up"), /invalid sorting method/);
    });
});

describe("sortByDate", function () {
    const dated = [
        { uuid: "a", created_at: "2025-03-02T10:00:00" },
        { uuid: "b", created_at: "2025-03-01T09:00:00" },
        { uuid: "c", created_at: "2025-03-02T18:00:00" }
    ];

    it("groups items by their day", function () {
        const result = sortByDate(dated, "by_day", "created_at") as Record<string, any[]>;
        assert.deepEqual(Object.keys(result), ["2025-03-02", "2025-03-01"]);
        assert.deepEqual(uuid(result["2025-03-02"]!), ["a", "c"]);
        assert.deepEqual(uuid(result["2025-03-01"]!), ["b"]);
    });

    it("lays out every day of the month of the first item", function () {
        const result = sortByDate(dated, "full_month_by_day", "created_at") as Record<string, any[]>;
        assert.equal(Object.keys(result).length, 31);
        assert.equal(Object.keys(result)[0], "2025-03-01");
        assert.equal(Object.keys(result).at(-1), "2025-03-31");
        assert.deepEqual(uuid(result["2025-03-02"]!), ["a", "c"]);
        assert.deepEqual(result["2025-03-15"], []);
        // a month of 28 days, and an item of another month left out
        const february = sortByDate([{ created_at: "2025-02-10T12:00:00" }, { created_at: "2025-03-01T12:00:00" }], "full_month_by_day", "created_at");
        assert.equal(Object.keys(february).length, 28);
    });

    it("lays out the days of the past month, up to today", function () {
        const today = new Date();
        const old = new Date(today.getFullYear() - 1, 0, 1, 12);
        const result = sortByDate([{ uuid: "today", created_at: today.toISOString() }, { uuid: "old", created_at: old.toISOString() }], "past_days_by_day", "created_at") as Record<string, any[]>;
        const keys = Object.keys(result);
        assert.ok(keys.length >= 28 && keys.length <= 32, String(keys.length));
        assert.deepEqual(uuid(result[keys.at(-1)!]!), ["today"]);
        assert.equal(Object.values(result).flat().length, 1);
    });

    it("refuses what is no list", function () {
        assert.throws(() => sortByDate("x" as any, "by_day", "created_at"), /input must be of type array/);
    });
});
