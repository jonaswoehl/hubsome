/**
 * the navigation in the context of a request of the website (scripts/route/context.ts): its links are in the language of the
 * request, whatever other visitors open meanwhile. run with `npm test` after a build
 */
import { beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";

import type { Navigation, SessionCache } from "@src/types/index.js";

import core from "../scripts/core/index.js";
import { getFrontendPublic } from "../scripts/route/context.js";
import { resetCache, seedCache, setting } from "./support/cache.js";

const page = { uuid: "page-1", slug: "about", title: "About", published: true };

/** the context of a visitor, before its resources are read */
function getContext(locale: string): SessionCache {
    return { connection: { request: { locale } }, session: {} } as unknown as SessionCache;
}

function getItem(navigation: unknown): Record<string, unknown> {
    return (navigation as Navigation[])[0]!.section![0]!.item![0] as unknown as Record<string, unknown>;
}

describe("the navigation of the context", () => {
    beforeEach(async () => {
        resetCache();
        seedCache({
            setting: setting({ core: { language: { method: "parameter", available: [{ locale: "de" }, { locale: "en" }] }, access: { private: { password: null } }, linkage: {} } }),
            collection: [{ uuid: "collection-1", type: "page" }],
            page: [page],
            navigation: [{ uuid: "navigation-1", code: "main", section: [{ uuid: "section-1", item: [{ uuid: page.uuid, _resource: "page" }] }] }]
        });
        await core.cache.core.cacheResourceLocale("page");
    });

    it("keeps the language of each request", async () => {
        const german = getContext("de");
        const english = getContext("en");
        await getFrontendPublic(german);
        await getFrontendPublic(english);
        assert.equal(getItem(german.navigation).url, "/de/about");
        assert.equal(getItem(english.navigation).url, "/en/about");
        assert.equal(getItem(german.navigation).title, "About");
    });

    it("leaves the navigation of the cache as it is", async () => {
        await getFrontendPublic(getContext("de"));
        assert.deepEqual(getItem(core.cache.core.get<Navigation>("navigation")), { uuid: page.uuid, _resource: "page" });
    });
});
