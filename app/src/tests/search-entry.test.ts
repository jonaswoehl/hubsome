/**
 * the entries of the search that are no items of a resource: registering a source, matching and merging them into
 * the result of a search. run with `npm test` after a build (`node --test` on the compiled files)
 */
import { describe, it, afterEach } from "node:test";
import assert from "node:assert/strict";

import {
    clearSearchSourceRegistered,
    getSearchSourceRegistered,
    groupSearchEntry,
    isSearchEntryMatch,
    mergeSearchEntry,
    normalizeSearchEntry,
    registerSearchSource
} from "../scripts/search/entry.js";
import type { SearchEntry } from "@src/types/index.js";

const taxRate: SearchEntry = {
    group: "menu",
    title: "Steuersätze",
    description: "Verwaltung von Steuersätzen",
    keyword: ["Tax rate", "Manage tax rates"],
    url: "/backend/tax_rate",
    icon: "calculate"
};

describe("search entry", () => {
    afterEach(() => clearSearchSourceRegistered());

    it("matches the title, description, keywords and address without regard to case", () => {
        assert.equal(isSearchEntryMatch(taxRate, "steuer"), true);
        assert.equal(isSearchEntryMatch(taxRate, "VERWALTUNG"), true);
        assert.equal(isSearchEntryMatch(taxRate, "tax"), true);
        assert.equal(isSearchEntryMatch(taxRate, "tax_rate"), true);
        assert.equal(isSearchEntryMatch(taxRate, "voucher"), false);
        assert.equal(isSearchEntryMatch(taxRate, "   "), false);
    });

    it("normalizes an entry and refuses one without group, title or url", () => {
        assert.equal(normalizeSearchEntry(null), null);
        assert.equal(normalizeSearchEntry({ title: "A", url: "/a" }), null);
        assert.equal(normalizeSearchEntry({ group: "Menu", title: "A", url: "/a" }), null);
        assert.equal(normalizeSearchEntry({ group: "menu", title: " ", url: "/a" }), null);
        assert.equal(normalizeSearchEntry({ group: "menu", title: "A", url: "" }), null);
        const entry = normalizeSearchEntry({
            group: "section",
            title: "Opening hours",
            url: "/#hours",
            description: 3,
            keyword: ["hours", 4, ""],
            icon: "../../secret",
            custom: { a: 1 }
        });
        assert.deepEqual(entry, {
            group: "section",
            title: "Opening hours",
            url: "/#hours",
            keyword: ["hours"],
            custom: { a: 1 }
        });
    });

    it("registers a source by its code and clears it on the next boot", () => {
        registerSearchSource({ code: "shop", target: "frontend", entry: [{ group: "shop", title: "Shop", url: "https://shop.example" }] });
        registerSearchSource({ code: "shop", target: "frontend", entry: () => [] });
        registerSearchSource({ code: "tools", target: "backend", entry: [] });
        assert.equal(getSearchSourceRegistered("frontend").length, 1);
        assert.equal(typeof getSearchSourceRegistered("frontend")[0]?.entry, "function");
        assert.equal(getSearchSourceRegistered("backend").length, 1);
        clearSearchSourceRegistered();
        assert.equal(getSearchSourceRegistered("frontend").length, 0);
    });

    it("refuses an invalid source", () => {
        assert.throws(() => registerSearchSource({ code: "A", target: "frontend", entry: [] }));
        assert.throws(() => registerSearchSource({ code: "shop", target: "api" as any, entry: [] }));
        assert.throws(() => registerSearchSource({ code: "shop", target: "frontend", entry: "x" as any }));
        assert.throws(() => registerSearchSource({ code: "shop", target: "frontend", entry: [{ group: "shop", title: "Shop" } as any] }));
    });

    it("groups the entries once each and marks them", () => {
        const grouped = groupSearchEntry([taxRate, { ...taxRate }, { ...taxRate, group: "other" }]);
        assert.equal(grouped.menu?.length, 1);
        assert.equal(grouped.other?.length, 1);
        assert.equal(grouped.menu?.[0]?._entry, true);
    });

    it("merges the entries into the result, limited to the resources asked for", () => {
        const result = mergeSearchEntry(
            { page: [{ uuid: "1", title: "About" }] },
            groupSearchEntry([{ ...taxRate, group: "page" }, taxRate])
        );
        assert.equal(result.page?.length, 2);
        assert.equal(result.menu?.length, 1);
        const limited = mergeSearchEntry({ page: [] }, groupSearchEntry([taxRate]), ["page"]);
        assert.equal(limited.menu, undefined);
    });
});
