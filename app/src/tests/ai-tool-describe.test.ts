/**
 * what the user reads before confirming a writing call of the assistant: the properties it sets, with the items they
 * refer to by their names. run with `npm test` after a build
 */
import { afterEach, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";

import type { Resource } from "@src/types/index.js";

import { coreTool } from "../scripts/ai/tool/core.js";
import { customResource, field, resetCache, seedCache } from "./support/cache.js";

const T1 = "a0000000-0000-4000-8000-000000000001";
const T2 = "a0000000-0000-4000-8000-000000000002";
const M1 = "b0000000-0000-4000-8000-000000000001";
const E1 = "c0000000-0000-4000-8000-000000000001";
const unknown = "f0000000-0000-4000-8000-000000000001";

function describeCall(name: string, argument: Record<string, unknown>) {
    return coreTool.find(item => item.name === name)?.describe?.(argument);
}

describe("the plan of the assistant", function () {
    beforeEach(function () {
        const eventField = [
            field("event", "headline", "text"),
            { ...field("event", "host", "select"), source_resource: "member" },
            { ...field("event", "topic", "multi_select"), source_resource: "tag" }
        ];
        seedCache({
            field: eventField,
            resource: [{ ...customResource("event"), field: eventField, name: "Event", identifier: "headline" } as Resource],
            tag: [{ uuid: T1, name: "Azubis" }, { uuid: T2, name: "Betriebe" }],
            member: [{ uuid: M1, first_name: "Ada", last_name: "Lovelace" }],
            post: [{ uuid: E1, slug: "telc", title: "telc B1" }],
            event: [{ uuid: E1, headline: "Summer party" }]
        });
    });

    afterEach(resetCache);

    it("names the tags of a post", function () {
        assert.deepEqual(describeCall("update_post", { uuid: E1, tag: [T1, T2], published: true }), {
            text: "change the post \"telc B1\" (/telc)",
            change: [{ name: "tag", value: "Azubis, Betriebe" }, { name: "published", value: "true" }]
        });
    });

    it("keeps the uuid of an item that does not exist, and shows an empty list as such", function () {
        assert.deepEqual(describeCall("update_post", { uuid: E1, tag: [T1, unknown] }), {
            text: "change the post \"telc B1\" (/telc)",
            change: [{ name: "tag", value: `Azubis, ${unknown}` }]
        });
        assert.deepEqual(describeCall("update_post", { uuid: E1, tag: [] }), {
            text: "change the post \"telc B1\" (/telc)",
            change: [{ name: "tag", value: "[]" }]
        });
    });

    it("names what the fields of a custom resource link to", function () {
        assert.deepEqual(describeCall("update_item", { resource: "event", uuid: E1, data: { host: M1, topic: [{ uuid: T2, data: { note: "x" } }], headline: "Autumn party" } }), {
            text: "change Event \"Summer party\"",
            change: [
                { name: "host", value: "Ada Lovelace" },
                { name: "topic", value: "Betriebe {\"data\":{\"note\":\"x\"}}" },
                { name: "headline", value: "\"Autumn party\"" }
            ]
        });
    });
});
