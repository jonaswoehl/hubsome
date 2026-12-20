/**
 * the mcp server for an api key acting for a member (see docs/mcp.md): the tools are those of the member access rules,
 * and every call answers what the member may - of that only what the key reaches. run with `npm test` after a build
 */
import { afterEach, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

import type { API, Field, MemberAccess, Resource } from "@src/types/index.js";

import { registerTools } from "../routes/mcp/index.js";
import { builder as a } from "../scripts/member-access/builder.js";
import { clearMemberAccessExtension, registerMemberAccessExtension } from "../scripts/member-access/rules.js";
import { clearMemberAccessValidator } from "../scripts/member-access/validator.js";
import { clearMemberAccessContext } from "../scripts/member-access/context.js";
import { customResource, field, resetCache, seedCache, setting } from "./support/cache.js";

const EXTENSION = "recipe_book";

const M1 = "11111111-1111-4111-8111-111111111111";
const M2 = "22222222-2222-4222-8222-222222222222";
const COL1 = "c0000000-0000-4000-8000-000000000001";
const COL2 = "c0000000-0000-4000-8000-000000000002";
const R_OWN = "r0000000-0000-4000-8000-000000000001";
const R_OTHER = "r0000000-0000-4000-8000-000000000002";
const R_DRAFT = "r0000000-0000-4000-8000-000000000003";

const collectionMember = a.or(a.field("collection", "owner").is(a.me), a.field("collection", "member").has(a.me));
const recipeRule: MemberAccess = {
    read: collectionMember,
    create: collectionMember,
    update: a.same("read"),
    delete: a.same("read"),
    field: { internal_note: { read: false, create: false, update: false } }
};
const collectionRule: MemberAccess = {
    read: a.or(a.field("owner").is(a.me), a.field("member").has(a.me))
};

const permissionAll = { create: true, read: true, update: true, delete: true };

function resourceConfig(permission = permissionAll) {
    return { active: true, filter: { query: null }, property: { mode: null, key: null }, permission };
}

/** a key acting for M1 - `unpublished` as the profile of open cuisine creates it */
function key(override: { unpublished?: boolean; resource?: Record<string, unknown> } = {}): API {
    return {
        uuid: "a0000000-0000-4000-8000-000000000001",
        name: "MCP",
        resource: "member",
        resource_uuid: M1,
        active: true,
        config: {
            access: { permission: permissionAll, admin: false, unpublished: override.unpublished ?? true },
            property: { mode: "exclude", key: null },
            resource: override.resource ?? {
                page: resourceConfig(),
                recipe: resourceConfig(),
                recipe_collection: resourceConfig()
            }
        }
    } as unknown as API;
}

/** a custom resource with its fields - the tools take their parameters from them */
function resourceWithField(code: string, fields: Field[]): Resource {
    return { ...customResource(code), field: fields } as Resource;
}

function seed(): void {
    const recipeField = [
        field("recipe", "collection", "select", "recipe_collection"),
        field("recipe", "title"),
        field("recipe", "internal_note")
    ];
    const collectionField = [
        field("recipe_collection", "owner", "select", "member"),
        field("recipe_collection", "member", "multi_select", "member")
    ];
    seedCache({
        setting: setting(),
        resource: [resourceWithField("recipe", recipeField), resourceWithField("recipe_collection", collectionField)],
        field: [...recipeField, ...collectionField],
        member: [
            { uuid: M1, first_name: "Ada", email: "ada@example.com" },
            { uuid: M2, first_name: "Bob", email: "bob@example.com" }
        ],
        recipe_collection: [
            { uuid: COL1, owner: M1, member: [], published: true, created_by: M1 },
            { uuid: COL2, owner: M2, member: [], published: true, created_by: M2 }
        ],
        recipe: [
            { uuid: R_OWN, title: "own", collection: COL1, internal_note: "secret", published: true, created_by: M1 },
            { uuid: R_OTHER, title: "other", collection: COL2, internal_note: null, published: true, created_by: M2 },
            { uuid: R_DRAFT, title: "draft", collection: COL1, internal_note: null, published: false, created_by: M1 }
        ],
        page: []
    });
    registerMemberAccessExtension(EXTENSION, "recipe", recipeRule, { custom: true });
    registerMemberAccessExtension(EXTENSION, "recipe_collection", collectionRule, { custom: true });
}

async function connect(apiData: API): Promise<Client> {
    const server = new McpServer({ name: "test", version: "0" });
    registerTools(server, apiData);
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    await server.connect(serverTransport);
    const client = new Client({ name: "test", version: "0" });
    await client.connect(clientTransport);
    return client;
}

async function call(client: Client, name: string, argument: Record<string, unknown> = {}): Promise<{ error: boolean; data: any }> {
    const result = await client.callTool({ name, arguments: argument }) as { isError?: boolean; content: { text: string }[] };
    const text = result.content[0]?.text ?? "";
    let data: unknown = text;
    try {
        data = JSON.parse(text);
    } catch {
        // an error is plain text
    }
    return { error: result.isError === true, data };
}

function reset(): void {
    resetCache();
    clearMemberAccessExtension();
    clearMemberAccessValidator();
    clearMemberAccessContext();
}

beforeEach(() => reset());
afterEach(() => reset());

describe("mcp for a key acting for a member", function () {
    it("offers the tools of the rules - no writes the rules do not open", async function () {
        seed();
        const client = await connect(key());
        const names = (await client.listTools()).tools.map(item => item.name).sort();
        // pages are read as hubsome shows them to members, never written
        assert.deepEqual(names, [
            "create_recipe",
            "delete_recipe",
            "get_page",
            "get_recipe",
            "get_recipe_collection",
            "list_page",
            "list_recipe",
            "list_recipe_collection",
            "update_recipe"
        ]);
    });

    it("offers nothing of a resource that is off for the key", async function () {
        seed();
        const client = await connect(key({ resource: { recipe_collection: resourceConfig({ create: false, read: true, update: false, delete: false }) } }));
        const names = (await client.listTools()).tools.map(item => item.name).sort();
        assert.deepEqual(names, ["get_recipe_collection", "list_recipe_collection"]);
    });

    it("lists and gets what the member may read, without the fields closed to them", async function () {
        seed();
        const client = await connect(key());
        const list = await call(client, "list_recipe");
        assert.equal(list.error, false);
        assert.deepEqual(list.data.items.map((item: { uuid: string }) => item.uuid).sort(), [R_OWN, R_DRAFT].sort());
        assert.equal(list.data.total, 2);
        assert.ok(list.data.items.every((item: Record<string, unknown>) => !("internal_note" in item)));

        const own = await call(client, "get_recipe", { uuid: R_OWN });
        assert.equal(own.error, false);
        assert.equal(own.data.title, "own");

        const other = await call(client, "get_recipe", { uuid: R_OTHER });
        assert.equal(other.error, true);
        assert.equal(other.data, `404 not_found: recipe ${R_OTHER} not found`);
    });

    it("keeps to the published items for a key without unpublished", async function () {
        seed();
        const client = await connect(key({ unpublished: false }));
        const list = await call(client, "list_recipe");
        assert.deepEqual(list.data.items.map((item: { uuid: string }) => item.uuid), [R_OWN]);
    });

    it("refuses a write into a collection of somebody else before it reaches a hook", async function () {
        seed();
        const client = await connect(key());
        const created = await call(client, "create_recipe", { title: "sneaky", collection: COL2 });
        assert.equal(created.error, true);
        assert.match(created.data, /^403 not_allowed:/);
        const moved = await call(client, "update_recipe", { uuid: R_OWN, collection: COL2 });
        assert.equal(moved.error, true);
        assert.match(moved.data, /^403 not_allowed:/);
        const closed = await call(client, "update_recipe", { uuid: R_OWN, internal_note: "mine now" });
        assert.equal(closed.error, true);
        assert.match(closed.data, /^422 field_not_writable:/);
        const deleted = await call(client, "delete_recipe", { uuid: R_OTHER });
        assert.equal(deleted.error, true);
        assert.match(deleted.data, /^404 not_found:/);
    });
});
