/**
 * what a card links to by its uuid (a field of type link) - see editor/link.ts and the helper itemUrl. run with
 * `npm test` after a build (`node --test` on the compiled files)
 */
import { beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";

import { getLinkGroup, getLinkUrl } from "../scripts/editor/link.js";
import itemUrl from "../scripts/helper/item-url.js";
import { customResource, resetCache, seedCache, setting } from "./support/cache.js";

const translate = (term: string) => term;

beforeEach(function () {
    resetCache();
    seedCache({
        setting: setting({ core: { language: { method: "parameter", available: [{ locale: "en" }, { locale: "de" }] } } }),
        collection: [{ uuid: "c1", slug: "blog", type: "post", default: true, published: true }],
        resource: [{ ...customResource("project"), name: "Projects", identifier: "headline" }, customResource("note")],
        page: [
            { uuid: "p1", slug: "index", title: "Start", published: true },
            { uuid: "p2", slug: "project", title: "Project", published: true, collection: [{ slug: "work", published: true }] },
            { uuid: "p3", slug: "draft", title: "Draft", published: false }
        ],
        post: [{ uuid: "b1", slug: "news", title: "News", published: true }],
        member: [{ uuid: "m1", slug: "jane", page_uuid: "p2", first_name: "Jane", last_name: "Doe", active: false }],
        project: [
            { uuid: "r1", slug: "garden", page_uuid: "p2", headline: "Garden" },
            { uuid: "r2", slug: "no-page", page_uuid: null, headline: "No page" },
            { uuid: "r3", slug: "hidden", page_uuid: "p3", headline: "Hidden" }
        ],
        note: [{ uuid: "n1", slug: null, page_uuid: "p2" }]
    } as never);
});

describe("getLinkGroup", function () {
    it("groups what has an address by resource, without empty groups", function () {
        assert.deepEqual(getLinkGroup(() => true, translate).map(group => [group.name, group.item.map(item => item.name)]), [
            ["Pages", ["Draft", "Project", "Start"]],
            ["Posts", ["News"]],
            ["Members", ["Jane Doe"]],
            ["Projects", ["Garden", "Hidden"]]
        ]);
    });

    it("leaves out the resources the user may not open", function () {
        assert.deepEqual(getLinkGroup(resource => resource === "post", translate).map(group => group.resource), ["post"]);
    });
});

describe("getLinkUrl", function () {
    it("gives the address in the language", function () {
        assert.equal(getLinkUrl("p1", "de"), "/de");
        assert.equal(getLinkUrl("p2", "en"), "/en/work/project");
        assert.equal(getLinkUrl("b1", "de"), "/de/blog/news");
        assert.equal(getLinkUrl("r1", "de"), "/de/work/garden");
    });

    it("has none for what is not online, has no page or is gone", function () {
        for (const uuid of ["p3", "m1", "r2", "r3", "n1", "gone"]) {
            assert.equal(getLinkUrl(uuid, "en"), null);
        }
    });
});

describe("itemUrl", function () {
    it("reads the language of the request and gives # without an address", function () {
        const options = { data: { root: { connection: { request: { locale: "de" } } } } } as never;
        assert.equal(itemUrl("R1", options), "/de/work/garden");
        assert.equal(itemUrl("gone", options), "#");
        assert.equal(itemUrl(null, options), "#");
    });
});
