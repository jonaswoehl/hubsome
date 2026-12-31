/**
 * the mcp server for an api key (see docs/mcp.md): the same rules as the api - the global permissions and those of
 * the resource, the items within the reach of the key, no secret and no field excluded from the api in an answer. run
 * with `npm test` after a build
 */
import { afterEach, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

import type { API, APIConfigPermission, Field, Resource } from "@src/types/index.js";

import { registerTools } from "../routes/mcp/index.js";
import { customResource, field, resetCache, seedCache, setting } from "./support/cache.js";

const R1 = "r0000000-0000-4000-8000-000000000001";
const R2 = "r0000000-0000-4000-8000-000000000002";
const R3 = "r0000000-0000-4000-8000-000000000003";
const P1 = "p0000000-0000-4000-8000-000000000001";

const permissionAll: APIConfigPermission = { create: true, read: true, update: true, delete: true };
const readOnly: APIConfigPermission = { create: false, read: true, update: false, delete: false };

function resourceConfig(permission: APIConfigPermission = permissionAll, active = true, query: string | null = null) {
    return { active, filter: { query }, property: { mode: null, key: null }, permission };
}

function key(override: { permission?: APIConfigPermission; resource?: Record<string, unknown> } = {}): API {
    return {
        uuid: "a0000000-0000-4000-8000-000000000001",
        name: "MCP",
        resource: null,
        resource_uuid: null,
        active: true,
        config: {
            access: { permission: override.permission ?? permissionAll, admin: false, unpublished: true },
            property: { mode: "exclude", key: null },
            resource: override.resource ?? {
                page: resourceConfig(),
                post: resourceConfig(),
                project: resourceConfig()
            }
        }
    } as unknown as API;
}

function seed(): void {
    const projectField: Field[] = [
        { ...field("project", "title"), api_exclude: false },
        { ...field("project", "internal_note"), api_exclude: true }
    ];
    seedCache({
        setting: setting(),
        resource: [{ ...customResource("project"), field: projectField } as Resource],
        field: projectField,
        project: [
            { uuid: R1, title: "one", internal_note: "hidden", api_secret: "s1", published: true },
            { uuid: R2, title: "two", internal_note: null, api_secret: "s2", published: true },
            { uuid: R3, title: "three", internal_note: null, api_secret: "s3", published: true }
        ],
        page: [{ uuid: P1, slug: "home", title: "Home", published: true }],
        post: []
    });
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

async function names(apiData: API): Promise<string[]> {
    const client = await connect(apiData);
    try {
        return (await client.listTools()).tools.map(item => item.name).sort();
    } catch (error) {
        // a server without a tool has no tools/list at all - the sdk answers it as an unknown method
        if ((error as { code?: number }).code === -32601) {
            return [];
        }
        throw error;
    }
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

beforeEach(() => resetCache());
afterEach(() => resetCache());

describe("mcp for an api key", function () {
    it("offers the tools of every action the key may run", async function () {
        seed();
        assert.deepEqual(await names(key()), [
            "create_page", "create_post", "create_project",
            "delete_item_media", "delete_page", "delete_post", "delete_project",
            "get_page", "get_post", "get_project",
            "list_media", "list_pages", "list_posts", "list_project",
            "set_item_media",
            "update_page", "update_post", "update_project"
        ]);
    });

    it("offers no write the global permissions leave out", async function () {
        seed();
        assert.deepEqual(await names(key({ permission: readOnly })), [
            "get_page", "get_post", "get_project",
            "list_media", "list_pages", "list_posts", "list_project"
        ]);
    });

    it("offers no write the permissions of the resource leave out", async function () {
        seed();
        const tools = await names(key({ resource: { page: resourceConfig(readOnly), project: resourceConfig({ ...readOnly, delete: true }) } }));
        assert.deepEqual(tools, ["delete_project", "get_page", "get_project", "list_media", "list_pages", "list_project"]);
    });

    it("offers nothing of a resource that is off for the key, or that it may not read", async function () {
        seed();
        const tools = await names(key({ resource: {
            page: resourceConfig(permissionAll, false),
            project: resourceConfig({ ...permissionAll, read: false })
        } }));
        assert.deepEqual(tools, []);
    });

    it("lists a custom resource paged, without secrets and fields excluded from the api", async function () {
        seed();
        const client = await connect(key());
        const first = await call(client, "list_project", { limit: 2 });
        assert.equal(first.error, false);
        assert.equal(first.data.total, 3);
        assert.equal(first.data.more, true);
        assert.deepEqual(first.data.items.map((item: { uuid: string }) => item.uuid), [R1, R2]);
        for (const item of first.data.items) {
            assert.equal("internal_note" in item, false);
            assert.equal("api_secret" in item, false);
        }
        const rest = await call(client, "list_project", { offset: 2, limit: 2 });
        assert.deepEqual(rest.data.items.map((item: { uuid: string }) => item.uuid), [R3]);
        assert.equal(rest.data.more, false);
    });

    it("gets an item without secrets and fields excluded from the api", async function () {
        seed();
        const client = await connect(key());
        const item = await call(client, "get_project", { uuid: R1 });
        assert.equal(item.error, false);
        assert.equal(item.data.title, "one");
        assert.equal("internal_note" in item.data, false);
        assert.equal("api_secret" in item.data, false);
    });

    it("does not find what the filter query of the key keeps from it", async function () {
        seed();
        const client = await connect(key({ resource: { project: resourceConfig(permissionAll, true, "title:two") } }));
        const outside = await call(client, "get_project", { uuid: R1 });
        assert.equal(outside.error, true);
        assert.equal(outside.data, `404 not_found: project ${R1} not found`);
        const deleted = await call(client, "delete_project", { uuid: R1 });
        assert.equal(deleted.error, true);
        assert.match(deleted.data, /^404 not_found:/);
        const list = await call(client, "list_project");
        assert.deepEqual(list.data.items.map((item: { uuid: string }) => item.uuid), [R2]);
    });

    it("answers a missing page as not found", async function () {
        seed();
        const client = await connect(key());
        const page = await call(client, "get_page", { slug: "home" });
        assert.equal(page.error, false);
        assert.equal(page.data.title, "Home");
        const missing = await call(client, "get_page", { slug: "nowhere" });
        assert.equal(missing.error, true);
        assert.equal(missing.data, "404 not_found: page nowhere not found");
    });
});
