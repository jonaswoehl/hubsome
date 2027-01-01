/** pages and posts written over the mcp keep what a call leaves out, their links included - see run.ts */
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

import type { API, Collection, Tag } from "@src/types/index.js";
import { boot, disconnect, get, hook, restoreConsole } from "./support.js";

const { registerTools } = await import("../../routes/mcp/index.js");

type Link = { uuid: string }[] | null;

let client: Client;
let news: string;
let guide: string;
const collection = { page: "", post: "" };

const uuids = (link: Link) => (link ?? []).map(item => item.uuid).sort();

async function callRaw(name: string, argument: Record<string, unknown>) {
    const result = await client.callTool({ name, arguments: argument }) as { isError?: boolean; content: { text: string }[] };
    return { error: result.isError === true, text: result.content[0]!.text };
}

async function call(name: string, argument: Record<string, unknown> = {}) {
    const { error, text } = await callRaw(name, argument);
    assert.ok(!error, text);
    return JSON.parse(text);
}

before(async function () {
    await boot();
    for (const name of ["News", "Guide"]) {
        await hook["tag/create"]({ name, slug: name.toLowerCase(), published: true, created_by: "setup" } as never);
    }
    news = get<Tag>("tag").find(item => item.name === "News")!.uuid;
    guide = get<Tag>("tag").find(item => item.name === "Guide")!.uuid;
    for (const type of ["page", "post"] as const) {
        await hook["collection/create"]({ slug: `mcp-${type}`, type, published: true, created_by: "setup" });
        collection[type] = get<Collection>("collection").find(item => item.slug === `mcp-${type}`)!.uuid;
    }
    const { uuid } = await hook["api/create"]({ name: "mcp", active: true, created_by: "setup" } as never) as { uuid: string };
    const key = get<API>("api").find(item => item.uuid === uuid)!;
    const permission = { create: true, read: true, update: true, delete: true };
    key.config.access.permission = permission;
    key.config.access.unpublished = true;
    for (const code of ["page", "post", "tag"]) {
        key.config.resource[code] = { ...key.config.resource[code]!, active: true, permission };
    }
    const server = new McpServer({ name: "test", version: "0" });
    registerTools(server, key);
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    await server.connect(serverTransport);
    client = new Client({ name: "test", version: "0" });
    await client.connect(clientTransport);
});

after(async function () {
    restoreConsole();
    await disconnect();
    setImmediate(() => process.exit());
});

describe("the tags over the mcp", function () {
    it("are listed", async function () {
        const listed = await call("list_tags");
        assert.ok(listed.some((item: Tag) => item.uuid === news && item.name === "News"));
    });

    for (const resource of ["page", "post"] as const) {
        it(`of a ${resource} are set on create and kept by an update without them, like its other links`, async function () {
            const created = await call(`create_${resource}`, { slug: `mcp-${resource}`, title: "One", meta_title: "Meta", tag: [news, guide] });
            assert.deepEqual(uuids(created.tag), [news, guide].sort());
            await hook["shared/patch"](created.uuid, resource, { collection: [collection[resource]] }, { updated_by: "setup" });
            await call(`update_${resource}`, { uuid: created.uuid, content: [{ type: "markdown", data: "new" }] });
            const stored = await call(`get_${resource}`, { uuid: created.uuid });
            assert.deepEqual(uuids(stored.tag), [news, guide].sort());
            assert.deepEqual(uuids(stored.collection), [collection[resource]]);
            assert.equal(stored.title, "One");
            assert.equal(stored.meta_title, "Meta");
            assert.equal(stored.content[0].data, "new");
        });

        it(`of a ${resource} are replaced and removed, one that does not exist is refused`, async function () {
            const { uuid } = await call(`get_${resource}`, { slug: `mcp-${resource}` });
            assert.deepEqual(uuids((await call(`update_${resource}`, { uuid, tag: [guide] })).tag), [guide]);
            const refused = await callRaw(`update_${resource}`, { uuid, tag: ["f0000000-0000-4000-8000-000000000001"] });
            assert.equal(refused.error, true);
            assert.match(refused.text, /^422 tag_not_found:/);
            assert.deepEqual(uuids((await call(`get_${resource}`, { uuid })).tag), [guide]);
            assert.deepEqual(uuids((await call(`update_${resource}`, { uuid, tag: [] })).tag), []);
        });
    }
});
