/**
 * the events a webhook or an event handler of an extension can subscribe to (see webhook/catalog.ts and
 * webhook/handler.ts): the keys of the events, the patterns of a subscription, the catalog the backend offers and the
 * handlers registered by `utility.event.on`.
 * run with `npm test` after a build (`node --test` on the compiled files)
 */
import { afterEach, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";

import type { EventRaw } from "@src/types/index.js";

import { getEventCatalog, getEventCatalogKeys, getEventKey, isSubscribed, subscriptionPattern } from "../scripts/webhook/catalog.js";
import { clearEventHandlerRegistered, registerEventHandler, runEventHandler } from "../scripts/webhook/handler.js";
import { resetCache, seedCache } from "./support/cache.js";

function event(resource: string, type: string): EventRaw {
    return { resource, event: type, resource_uuid: "00000000-0000-0000-0000-000000000001", data: null } as unknown as EventRaw;
}

/** lets the handlers started in the background run */
function settle(): Promise<void> {
    return new Promise(resolve => setImmediate(resolve));
}

describe("event key", function () {
    it("joins the resource and what happened", function () {
        assert.equal(getEventKey({ resource: "page", event: "update" } as EventRaw), "page.update");
    });

    it("writes the slashes of an event as dots", function () {
        assert.equal(getEventKey({ resource: "project", event: "media/create" } as EventRaw), "project.media.create");
        assert.equal(getEventKey({ resource: "api", event: "token/delete" } as EventRaw), "api.token.delete");
    });
});

describe("subscription", function () {
    it("takes a key, a key ending in a wildcard and the wildcard alone", function () {
        for (const pattern of ["*", "page.update", "page.*", "project.media.create", "project.media.*", "payment_method.create", "my-resource.create"]) {
            assert.ok(subscriptionPattern.test(pattern), pattern);
        }
    });

    it("refuses a wildcard that does not end a key, empty parts and other characters", function () {
        for (const pattern of ["", "page.", ".page", "page..update", "*.update", "page.*.create", "page*", "page update", "page/update", "**"]) {
            assert.ok(!subscriptionPattern.test(pattern), pattern);
        }
    });

    it("sends an event to the key it was subscribed to", function () {
        assert.equal(isSubscribed(["page.update"], "page.update"), true);
        assert.equal(isSubscribed(["page.update"], "page.create"), false);
        assert.equal(isSubscribed([], "page.update"), false);
    });

    it("sends every event to the wildcard alone", function () {
        assert.equal(isSubscribed(["*"], "page.update"), true);
        assert.equal(isSubscribed(["*"], "project.media.create"), true);
    });

    it("sends the events of a prefix to its wildcard", function () {
        assert.equal(isSubscribed(["page.*"], "page.update"), true);
        assert.equal(isSubscribed(["page.*"], "page.media.create"), true);
        assert.equal(isSubscribed(["project.media.*"], "project.media.delete"), true);
        assert.equal(isSubscribed(["project.media.*"], "project.update"), false);
    });

    it("does not send the events of another resource that starts alike to a wildcard", function () {
        assert.equal(isSubscribed(["page.*"], "pages.update"), false);
        assert.equal(isSubscribed(["payment.*"], "payment_method.create"), false);
    });

    it("sends an event once one of the keys matches", function () {
        assert.equal(isSubscribed(["order.create", "page.*"], "page.delete"), true);
    });
});

describe("event catalog", function () {
    beforeEach(() => resetCache());
    afterEach(() => resetCache());

    it("lists the core resources with their events and names", function () {
        const catalog = getEventCatalog();
        const page = catalog.find(item => item.resource === "page");
        assert.ok(page);
        assert.equal(typeof page.label, "string");
        assert.deepEqual(page.event.map(item => item.key), [
            "page.create",
            "page.update",
            "page.delete",
            "page.media.create",
            "page.media.delete",
            "page.share.create",
            "page.share.update",
            "page.share.delete",
            "page.publication.schedule"
        ]);
        assert.deepEqual(page.event[3], { key: "page.media.create", action: "media.create", label: "Media added" });
        const order = catalog.find(item => item.resource === "order");
        assert.deepEqual(order?.event.map(item => item.label), ["Created", "Updated", "Cancelled", "Oversold", "Invoice created", "Invoice cancelled"]);
    });

    it("names the resources the terms do not know", function () {
        const catalog = getEventCatalog();
        assert.equal(catalog.find(item => item.resource === "setting")?.label, "Settings");
        assert.equal(catalog.find(item => item.resource === "global")?.label, "Variable");
    });

    it("names every action in words", function () {
        for (const item of getEventCatalog()) {
            for (const entry of item.event) {
                assert.notEqual(entry.label, entry.action, entry.key);
                assert.equal(entry.key, `${item.resource}.${entry.action}`);
            }
        }
    });

    it("has no key twice", function () {
        const keys = getEventCatalogKeys();
        assert.equal(new Set(keys).size, keys.length);
        assert.ok(keys.includes("setting.update"));
        assert.ok(keys.every(key => subscriptionPattern.test(key)), "every key can be subscribed to");
    });

    it("adds the custom resources after the core ones, named as they are", function () {
        seedCache({ resource: [{ code: "project", name: "Projects" }] });
        const catalog = getEventCatalog();
        const project = catalog.at(-1);
        assert.equal(project?.resource, "project");
        assert.equal(project?.label, "Projects");
        assert.ok(project?.event.some(item => item.key === "project.media.create"));
        assert.ok(project?.event.some(item => item.key === "project.share.delete"));
        assert.ok(getEventCatalogKeys().includes("project.update"));
    });

    it("offers the scheduled publication where the items are published", function () {
        seedCache({ resource: [{ code: "project", name: "Projects", template: "shared" }, { code: "subscriber", name: "Subscribers", template: "member" }] });
        const keys = getEventCatalogKeys();
        assert.ok(keys.includes("project.publication.schedule"));
        assert.ok(keys.includes("article.publication.schedule"));
        assert.ok(!keys.includes("subscriber.publication.schedule"));
        assert.ok(!keys.includes("order.publication.schedule"));
    });

    it("does not list a custom resource with the id of a core one twice", function () {
        seedCache({ resource: [{ code: "page", name: "Pages" }] });
        assert.equal(getEventCatalog().filter(item => item.resource === "page").length, 1);
    });
});

describe("event handler", function () {
    beforeEach(() => clearEventHandlerRegistered());
    afterEach(() => clearEventHandlerRegistered());

    it("calls a handler subscribed to the key of the event, with the event", async function () {
        const called: EventRaw[] = [];
        registerEventHandler("shop", "order.create", item => {
            called.push(item);
        });
        const created = event("order", "create");
        runEventHandler(created);
        runEventHandler(event("order", "update"));
        await settle();
        assert.deepEqual(called, [created]);
    });

    it("calls the handlers of a wildcard and of every event", async function () {
        const called: string[] = [];
        registerEventHandler("shop", "order.*", item => void called.push(`order.* ${item.event}`));
        registerEventHandler("log", "*", item => void called.push(`* ${item.resource}.${item.event}`));
        runEventHandler(event("order", "cancel"));
        runEventHandler(event("page", "media/create"));
        await settle();
        assert.deepEqual(called.sort(), ["* order.cancel", "* page.media/create", "order.* cancel"]);
    });

    it("matches the key with dots for an event with slashes", async function () {
        let calls = 0;
        registerEventHandler("gallery", "project.media.create", () => void calls++);
        runEventHandler(event("project", "media/create"));
        await settle();
        assert.equal(calls, 1);
    });

    it("does not wait for a handler", async function () {
        let calls = 0;
        registerEventHandler("shop", "*", () => void calls++);
        runEventHandler(event("order", "create"));
        assert.equal(calls, 0);
        await settle();
        assert.equal(calls, 1);
    });

    it("runs the other handlers when one fails, and is not failed by it", async function (context) {
        const errorLog = context.mock.method(console, "error", () => undefined);
        const called: string[] = [];
        registerEventHandler("broken", "*", () => {
            throw new Error("handler failed");
        });
        registerEventHandler("rejecting", "*", async () => {
            throw new Error("handler rejected");
        });
        registerEventHandler("working", "*", () => void called.push("working"));
        assert.doesNotThrow(() => runEventHandler(event("order", "create")));
        await settle();
        assert.deepEqual(called, ["working"]);
        assert.equal(errorLog.mock.callCount(), 2);
        assert.match(String(errorLog.mock.calls[0]!.arguments[0]), /extension broken for order\.create failed/);
    });

    it("refuses an invalid pattern and a handler that is no function", function () {
        assert.throws(() => registerEventHandler("shop", "order.*.create", () => undefined), (error: unknown) => typeof error === "string" && error.startsWith("invalid event pattern order.*.create"));
        assert.throws(() => registerEventHandler("shop", 1 as unknown as string, () => undefined), (error: unknown) => typeof error === "string" && error.startsWith("invalid event pattern"));
        assert.throws(() => registerEventHandler("shop", "order.create", "handler" as never), (error: unknown) => error === "an event handler has to be a function");
    });

    it("calls nothing once the handlers are cleared", async function () {
        let calls = 0;
        registerEventHandler("shop", "*", () => void calls++);
        clearEventHandlerRegistered();
        runEventHandler(event("order", "create"));
        await settle();
        assert.equal(calls, 0);
    });
});
