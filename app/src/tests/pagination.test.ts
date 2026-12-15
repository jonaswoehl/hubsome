/**
 * the pagination of a list (see route/pagination.ts): the items of a page, its position and the pages around it, and
 * the helpers to sort and cut a list.
 * run with `npm test` after a build (`node --test` on the compiled files)
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { orderAlphabetically, ResourcePagination, trimArray } from "../scripts/route/pagination.js";

/** a list of `count` items, numbered from 1 */
function list(count: number): { id: number }[] {
    return Array.from({ length: count }, (_, index) => ({ id: index + 1 }));
}

function ids(items: Record<string, any>[]): number[] {
    return items.map(item => item.id);
}

describe("pagination", function () {
    it("gives the first page", function () {
        const pagination = new ResourcePagination(list(25), 10, 1);
        assert.deepEqual(ids(pagination.current as Record<string, any>[]), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
        assert.deepEqual(pagination.meta, { total: 25, limit: 10, page: 1, from: 1, to: 10 });
        assert.equal(pagination.page.total, 3);
        assert.equal(pagination.page.current, 1);
        assert.equal(pagination.page.first, 1);
        assert.equal(pagination.page.last, 3);
        assert.equal(pagination.page.previous, null);
        assert.equal(pagination.page.next, 2);
    });

    it("gives the last page, which may hold fewer items", function () {
        const pagination = new ResourcePagination(list(25), 10, 3);
        assert.deepEqual(ids(pagination.current as Record<string, any>[]), [21, 22, 23, 24, 25]);
        assert.deepEqual(pagination.meta, { total: 25, limit: 10, page: 3, from: 21, to: 25 });
        assert.equal(pagination.page.previous, 2);
        assert.equal(pagination.page.next, null);
    });

    it("gives a page in the middle", function () {
        const pagination = new ResourcePagination(list(25), 10, 2);
        assert.deepEqual(pagination.meta, { total: 25, limit: 10, page: 2, from: 11, to: 20 });
        assert.equal(pagination.page.previous, 1);
        assert.equal(pagination.page.next, 3);
    });

    it("gives the last page for a page beyond the end", function () {
        const pagination = new ResourcePagination(list(25), 10, 99);
        assert.equal(pagination.page.current, 3);
        assert.equal(pagination.meta.page, 3);
        assert.deepEqual(ids(pagination.current as Record<string, any>[]), [21, 22, 23, 24, 25]);
    });

    it("gives the first page for page 0, a negative page and no page", function () {
        for (const page of [0, -5, NaN, undefined as unknown as number]) {
            const pagination = new ResourcePagination(list(25), 10, page);
            assert.equal(pagination.page.current, 1, String(page));
            assert.equal(pagination.meta.from, 1);
        }
    });

    it("gives one empty page for an empty list", function () {
        const pagination = new ResourcePagination([], 10, 1);
        assert.deepEqual(pagination.current, []);
        assert.deepEqual(pagination.meta, { total: 0, limit: 10, page: 1, from: 0, to: 0 });
        assert.equal(pagination.page.total, 1);
        assert.equal(pagination.page.last, 1);
        assert.equal(pagination.page.previous, null);
        assert.equal(pagination.page.next, null);
        assert.deepEqual(pagination.page.all, [{ index: 1, current: true }]);
        assert.equal(new ResourcePagination([], 10, 7).page.current, 1);
    });

    it("refuses a page size of 0 or below", function () {
        for (const limit of [0, -1, -10]) {
            assert.throws(() => new ResourcePagination(list(5), limit, 1), (error: unknown) => error === "pagination limit must be at least 1");
        }
    });

    it("gives every item on one page when the page size is larger than the list", function () {
        const pagination = new ResourcePagination(list(3), 50, 1);
        assert.deepEqual(ids(pagination.current as Record<string, any>[]), [1, 2, 3]);
        assert.equal(pagination.page.total, 1);
    });

    it("fills the last page exactly", function () {
        const pagination = new ResourcePagination(list(20), 10, 2);
        assert.equal(pagination.page.total, 2);
        assert.deepEqual(pagination.meta, { total: 20, limit: 10, page: 2, from: 11, to: 20 });
    });

    it("lists every page and marks the current one", function () {
        const pagination = new ResourcePagination(list(25), 10, 2);
        assert.deepEqual(pagination.page.all, [
            { index: 1, current: false },
            { index: 2, current: true },
            { index: 3, current: false }
        ]);
    });

    it("gives up to five pages around the current one", function () {
        const range = (page: number, total = 10) => new ResourcePagination(list(total), 1, page).page.range.map(item => item.index);
        assert.deepEqual(range(1), [1, 2, 3, 4, 5]);
        assert.deepEqual(range(2), [1, 2, 3, 4, 5]);
        assert.deepEqual(range(5), [3, 4, 5, 6, 7]);
        assert.deepEqual(range(9), [6, 7, 8, 9, 10]);
        assert.deepEqual(range(10), [6, 7, 8, 9, 10]);
        assert.deepEqual(range(2, 3), [1, 2, 3]);
        assert.deepEqual(range(1, 1), [1]);
        const pagination = new ResourcePagination(list(10), 1, 5);
        assert.deepEqual(pagination.page.range.filter(item => item.current).map(item => item.index), [5]);
    });

    it("does not change the list given", function () {
        const items = list(5);
        new ResourcePagination(items, 2, 2);
        assert.deepEqual(ids(items), [1, 2, 3, 4, 5]);
    });
});

describe("order alphabetically", function () {
    it("sorts by the key given, regardless of case", function () {
        const sorted = orderAlphabetically([{ name: "banana" }, { name: "Cherry" }, { name: "apple" }, { name: "Apricot" }], "name");
        assert.deepEqual(sorted.map(item => item.name), ["apple", "Apricot", "banana", "Cherry"]);
    });

    it("keeps the order of items that are equal but for the case", function () {
        const sorted = orderAlphabetically([{ name: "b", id: 1 }, { name: "B", id: 2 }, { name: "a", id: 3 }], "name");
        assert.deepEqual(ids(sorted), [3, 1, 2]);
    });

    it("sorts the list in place", function () {
        const items = [{ name: "b" }, { name: "a" }];
        assert.equal(orderAlphabetically(items, "name"), items);
        assert.equal(items[0]!.name, "a");
    });

    it("gives an empty list back empty", function () {
        assert.deepEqual(orderAlphabetically([], "name"), []);
    });
});

describe("trim an array", function () {
    it("cuts the items from the offset, as many as the limit", function () {
        assert.deepEqual(ids(trimArray(list(10), 3, 4)), [5, 6, 7]);
    });

    it("starts at the beginning without an offset", function () {
        assert.deepEqual(ids(trimArray(list(10), 2)), [1, 2]);
    });

    it("gives what is left at the end", function () {
        assert.deepEqual(ids(trimArray(list(10), 5, 8)), [9, 10]);
        assert.deepEqual(trimArray(list(10), 5, 10), []);
    });

    it("gives nothing for a limit of 0 and for an empty list", function () {
        assert.deepEqual(trimArray(list(10), 0), []);
        assert.deepEqual(trimArray([], 5), []);
    });
});
