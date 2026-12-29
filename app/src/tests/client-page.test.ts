/**
 * the pages the tabs of a session have open (scripts/session/client-page.ts): which one a socket gets, and what a
 * listener sees of the request. run with `npm test` after a build
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import type { ListenerServerData, SessionCache, SessionConnection } from "@src/types/index.js";

import * as clientPage from "../scripts/session/client-page.js";

function getConnection(clientUuid: string, slug: string): SessionConnection {
    return { client_uuid: clientUuid, request: { resource_slug: slug, query: { path: `/${slug}` } } } as unknown as SessionConnection;
}

function register(clientUuid: string, sessionId: string, slug = clientUuid): void {
    clientPage.register({ session_id: sessionId, target: "frontend", connection: getConnection(clientUuid, slug), site_url: { path: `/${slug}`, base: "" } });
}

describe("the page of a client", () => {
    it("is only given to the session it was rendered for", () => {
        register("own", "session-1");
        assert.equal(clientPage.claim("own", "document-1", "session-1"), "own");
        assert.equal(clientPage.get("own", "session-2"), null);
        const foreign = clientPage.claim("own", "document-1", "session-2");
        assert.notEqual(foreign, "own");
        assert.equal(clientPage.get(foreign, "session-2"), null);
        assert.notEqual(clientPage.claim("unknown", "document-1", "session-1"), "unknown");
    });

    it("stays with a document that connects again, a duplicated tab gets a copy of its own", () => {
        register("twice", "session-3");
        clientPage.claim("twice", "document-1", "session-3");
        assert.equal(clientPage.claim("twice", "document-1", "session-3"), "twice");
        const copyUuid = clientPage.claim("twice", "document-2", "session-3");
        assert.notEqual(copyUuid, "twice");
        const copy = clientPage.get(copyUuid, "session-3")!;
        assert.equal(copy.connection.client_uuid, copyUuid);
        copy.connection.request.query!.path = "/other";
        assert.equal(clientPage.get("twice", "session-3")!.connection.request.query!.path, "/twice");
        // once the first one is gone, its uuid is free
        clientPage.release("twice");
        assert.equal(clientPage.claim("twice", "document-3", "session-3"), "twice");
    });

    it("keeps the listeners bound before it is rendered", () => {
        clientPage.bindListener("banner", { uuid: "listener-1" } as unknown as ListenerServerData);
        register("banner", "session-4");
        clientPage.bindListener("banner", { uuid: "listener-2" } as unknown as ListenerServerData);
        assert.deepEqual([...clientPage.get("banner", "session-4")!.listener.keys()], ["listener-1", "listener-2"]);
    });

    it("gives the context of the session with its own request", () => {
        register("context", "session-5", "about");
        const session = { connection: getConnection("later", "contact"), site: { name: "Site", url: { root: "root", path: "/contact" } }, page: [] } as unknown as SessionCache;
        const context = clientPage.getContext(session, clientPage.get("context", "session-5"));
        assert.equal(context.connection.request.resource_slug, "about");
        assert.deepEqual(context.site.url, { root: "root", path: "/about", base: "" });
        assert.equal(context.page, session.page);
        assert.equal(clientPage.getContext(session, null), session);
    });

    it("is dropped with its session, and once a session has too many that are not connected", () => {
        register("first", "session-6");
        register("open", "session-6");
        clientPage.claim("open", "document-1", "session-6");
        for (let index = 0; index < 120; index++) {
            register(`visited-${index}`, "session-6");
        }
        assert.equal(clientPage.get("first", "session-6"), null);
        assert.ok(clientPage.get("open", "session-6"));
        assert.ok(clientPage.get("visited-119", "session-6"));
        const removed = clientPage.sweep(sessionId => sessionId !== "session-6");
        assert.ok(removed.includes("visited-119"));
        assert.ok(!removed.includes("open"));
    });
});
