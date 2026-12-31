/** the cover of a post set, replaced and removed by the tools of the assistant and of the mcp server - see run.ts */
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import sharp from "sharp";

import type { AiToolActor, API, Post } from "@src/types/index.js";
import { boot, connection, core, disconnect, get, hook, restoreConsole } from "./support.js";

const { coreTool } = await import("../../scripts/ai/tool/core.js");
const { registerTools } = await import("../../routes/mcp/index.js");
const { getAssetRoot } = await import("../../scripts/shared/asset-version.js");
const { makePathAbsolute } = await import("../../scripts/file/utility.js");

const actor: AiToolActor = { kind: "user", uuid: "setup", can: () => true };
const run = (name: string, argument: Record<string, unknown>) => coreTool.find(item => item.name === name)!.run(argument, actor) as Promise<any>;
const image = (color: string) => sharp({ create: { width: 40, height: 20, channels: 3, background: color } }).png().toBuffer();
const dataUri = async (color: string) => `data:image/png;base64,${(await image(color)).toString("base64")}`;

/** the color of the cover as it is stored */
async function getColor(uuid: string): Promise<number[]> {
    const file = makePathAbsolute(`/post/${uuid}/cover/cover.png`, "media");
    return [...(await sharp(await fs.readFile(file)).removeAlpha().raw().toBuffer()).subarray(0, 3)];
}

async function getEvent(uuid: string): Promise<string[]> {
    const result = await connection.query<{ event: string }>("SELECT event FROM event WHERE resource_uuid = $1", [uuid]);
    return result.rows.map(item => item.event).filter(item => item.startsWith("media/")).sort();
}

let first: string;
let second: string;

before(async function () {
    await boot();
    await hook["post/create"]({ slug: "first", title: "First", created_by: "setup" });
    await hook["post/create"]({ slug: "second", title: "Second", created_by: "setup" });
    first = get<Post>("post").find(item => item.slug === "first")!.uuid;
    second = get<Post>("post").find(item => item.slug === "second")!.uuid;
});

after(async function () {
    restoreConsole();
    await disconnect();
    setImmediate(() => process.exit());
});

describe("the cover of a post", function () {
    it("is set and replaced by the assistant", async function () {
        const set = await run("set_item_media", { resource: "post", uuid: first, type: "cover", source: await dataUri("#ff0000") });
        assert.equal(set.media.cover.length, 1);
        assert.deepEqual(Object.keys(set.media.cover[0].size).sort(), ["l", "m", "s"]);
        assert.deepEqual(await getColor(first), [255, 0, 0]);
        await run("set_item_media", { resource: "post", uuid: first, type: "cover", source: await dataUri("#0000ff") });
        assert.deepEqual(await getColor(first), [0, 0, 255]);
        const post = await run("get_post", { uuid: first });
        assert.equal(post.cover, `/media/post/${first}/cover/cover.webp`);
        assert.deepEqual(await getEvent(first), ["media/create", "media/create"]);
    });

    it("is taken from an asset of the theme", async function () {
        const file = path.join(getAssetRoot("frontend"), "item-image-test.png");
        await fs.writeFile(file, await image("#00ff00"));
        try {
            assert.ok((await run("list_media", { asset: true })).item.some((item: { path: string }) => item.path === "/assets/item-image-test.png"));
            await run("set_item_media", { resource: "post", uuid: second, type: "cover", source: "/assets/item-image-test.png" });
        } finally {
            await fs.rm(file, { force: true });
        }
        assert.deepEqual(await getColor(second), [0, 255, 0]);
    });

    it("is copied from another post and removed over the mcp", async function () {
        const { uuid } = await hook["api/create"]({ name: "mcp", active: true, created_by: "setup" } as never) as { uuid: string };
        const key = get<API>("api").find(item => item.uuid === uuid)!;
        const permission = { create: true, read: true, update: true, delete: true };
        key.config.access.permission = permission;
        key.config.access.unpublished = true;
        key.config.resource.post = { ...key.config.resource.post!, active: true, permission };
        const server = new McpServer({ name: "test", version: "0" });
        registerTools(server, key);
        const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
        await server.connect(serverTransport);
        const client = new Client({ name: "test", version: "0" });
        await client.connect(clientTransport);
        const call = async function (name: string, argument: Record<string, unknown>) {
            const result = await client.callTool({ name, arguments: argument }) as { isError?: boolean; content: { text: string }[] };
            assert.ok(!result.isError, result.content[0]!.text);
            return JSON.parse(result.content[0]!.text);
        };
        // a size of the image is given - its original is taken
        await call("set_item_media", { resource: "post", uuid: second, type: "cover", source: `/media/post/${first}/cover/cover_s.webp` });
        assert.deepEqual(await getColor(second), [0, 0, 255]);
        assert.equal((await call("get_post", { uuid: second })).media.cover.length, 1);
        const listed = await call("list_media", { resource: "post", uuid: second });
        assert.deepEqual(listed.items[0].media.cover, [{ name: "cover", path: `/media/post/${second}/cover/cover.webp` }]);
        const removed = await call("delete_item_media", { resource: "post", uuid: second, type: "cover" });
        assert.equal(removed.media, null);
        assert.deepEqual((await call("list_media", { resource: "post", uuid: second })).items[0].media, { cover: [] });
        assert.equal((await call("list_posts", {})).find((item: { uuid: string }) => item.uuid === second).cover, null);
        assert.equal(core.cache.core.get<{ path: string }>("file")?.some(item => item.path === `/post/${second}/cover`) ?? false, false);
        assert.ok((await getEvent(second)).includes("media/delete"));
        // the cover of the other post stays
        assert.deepEqual(await getColor(first), [0, 0, 255]);
    });
});
