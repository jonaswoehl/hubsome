/**
 * what `shared/update` writes of the columns an update leaves out - see hook/shared/update.ts. the database writes
 * slug, page_uuid, sitemap_exclude and the status on every update, so the hook takes those left out from the stored
 * item. run with `npm test` after a build (`node --test` on the compiled files)
 */
import { beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";

// the hooks import each other - loaded through core first, as hubsome does on boot
import "../scripts/core/index.js";
import { fillStoredColumn } from "../scripts/hook/shared/update.js";
import { resetCache, seedCache } from "./support/cache.js";

const stored = {
    uuid: "r1",
    title: "Draft",
    slug: "my-project",
    page_uuid: "p1",
    sitemap_exclude: true,
    published: false
};

describe("fillStoredColumn", function () {
    beforeEach(function () {
        resetCache();
        seedCache({ project: [structuredClone(stored)] });
    });

    it("keeps the stored columns an update leaves out", function () {
        const filled = fillStoredColumn({ uuid: "r1", title: "Renamed" } as never, "project") as unknown as Record<string, unknown>;
        assert.equal(filled.title, "Renamed");
        assert.equal(filled.published, false);
        assert.equal(filled.slug, "my-project");
        assert.equal(filled.page_uuid, "p1");
        assert.equal(filled.sitemap_exclude, true);
    });

    it("writes the columns given, null as well", function () {
        const filled = fillStoredColumn({ uuid: "r1", published: true, slug: null, sitemap_exclude: false } as never, "project") as unknown as Record<string, unknown>;
        assert.equal(filled.published, true);
        assert.equal(filled.slug, null);
        assert.equal(filled.sitemap_exclude, false);
        assert.equal(filled.page_uuid, "p1");
    });

    it("adds no column the stored item does not have", function () {
        const filled = fillStoredColumn({ uuid: "r1" } as never, "project") as unknown as Record<string, unknown>;
        assert.equal("active" in filled, false);
    });

    it("leaves the data as it is for an item that is not cached", function () {
        const data = { uuid: "unknown", title: "x" };
        assert.deepEqual(fillStoredColumn(data as never, "project"), data);
        resetCache();
        assert.deepEqual(fillStoredColumn(data as never, "project"), data);
    });

    it("changes nothing in the data it was given", function () {
        const data = { uuid: "r1", title: "Renamed" };
        fillStoredColumn(data as never, "project");
        assert.deepEqual(data, { uuid: "r1", title: "Renamed" });
    });
});
