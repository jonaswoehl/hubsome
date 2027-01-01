/**
 * the localized copies of the core cache (scripts/core/cache/core.ts): the items with an address have one in every
 * language, also without a text to translate. run with `npm test` after a build
 */
import { beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";

import connection from "../scripts/database/setup/connection.js";
import core from "../scripts/core/index.js";
import { aliasMap, rebuildAliasMap } from "../routes/frontend/site.js";
import { customResource, field, resetCache, seedCache, setting } from "./support/cache.js";

const url = (resource: string, locale: string) => core.cache.core.get<{ url?: string }>(resource, locale)?.map(item => item.url);

describe("the localized copies of items with an address", () => {
    beforeEach(async () => {
        resetCache();
        seedCache({
            setting: setting({ core: { language: { method: "parameter", available: [{ locale: "en" }, { locale: "de" }] } } }),
            collection: [{ uuid: "collection-1", type: "page" }],
            resource: [customResource("project")],
            field: [field("project", "title")],
            page: [{ uuid: "page-1", slug: "detail", title: "Detail", published: true }],
            project: [{ uuid: "project-1", slug: "garden", page_uuid: "page-1", title: "Garden" }],
            business: [{ uuid: "business-1", slug: "acme", page_uuid: "page-1", name: "Acme" }],
            member: [{ uuid: "member-1", slug: "jane", page_uuid: "page-1" }]
        } as never);
        rebuildAliasMap();
        await core.cache.core.buildLocaleCache();
    });

    it("exist for a custom resource without a field to translate", () => {
        assert.deepEqual(url("project", "de"), ["/de/garden"]);
        assert.deepEqual(url("project", "en"), ["/en/garden"]);
    });

    it("exist for the businesses and the members", () => {
        assert.deepEqual(url("business", "de"), ["/de/acme"]);
        assert.deepEqual(url("member", "de"), ["/de/jane"]);
    });

    it("are gone with the last item of a resource", async (t) => {
        core.cache.core.set("member", null);
        await core.cache.core.cacheResourceLocale("member");
        assert.equal(url("member", "de"), undefined);
        // read anew from the database, as the delete of a business does
        t.mock.method(connection, "query", async () => ({ rows: [], rowCount: 0 }));
        await core.cache.core.initializeResource("business");
        assert.equal(url("business", "de"), undefined);
        assert.equal(aliasMap.has("acme"), false);
        assert.equal(aliasMap.get("garden"), "project");
    });

    it("follow the address of the page that renders them", async (t) => {
        const page = core.cache.core.get<{ collection?: unknown }>("page")[0]!;
        page.collection = [{ slug: "work", published: true }];
        t.mock.method(connection, "query", async () => ({ rows: [], rowCount: 0 }));
        await core.cache.core.initializeResource("unit");
        for (const [resource, slug] of [["project", "garden"], ["business", "acme"], ["member", "jane"]] as const) {
            assert.deepEqual(url(resource, "en"), [`/en/work/${slug}`]);
            assert.deepEqual(url(resource, "de"), [`/de/work/${slug}`]);
        }
    });
});
