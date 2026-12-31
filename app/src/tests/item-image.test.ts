/**
 * the images of an item as the tools of the mcp server and of the assistant set and remove them - which types an item
 * has, where an image may come from and who may do it. nothing is written: that needs a database. run with `npm test`
 * after a build
 */
import { afterEach, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import sharp from "sharp";

import type { API, Resource } from "@src/types/index.js";

import { registerTools } from "../routes/mcp/index.js";
import { coreTool } from "../scripts/ai/tool/core.js";
import { getCoverPath, getImageType, getItemImage, listItemImage, readImage } from "../scripts/file/item-image.js";
import { customResource, field, mediaFile, resetCache, seedCache, setting } from "./support/cache.js";

const P1 = "a0000000-0000-4000-8000-000000000001";
const P2 = "a0000000-0000-4000-8000-000000000002";
const R1 = "b0000000-0000-4000-8000-000000000001";

/** a red square of 64 pixels, as an iPhone stores its photos */
const heic = "AAAAJGZ0eXBoZWljAAAAAG1pZjFNaVBybWlhZk1pSEJoZWljAAABwm1ldGEAAAAAAAAAIWhkbHIAAAAAAAAAAHBpY3QAAAAAAAAAAAAAAAAAAAAAJGRpbmYAAAAcZHJlZgAAAAAAAAABAAAADHVybCAAAAABAAAADnBpdG0AAAAAAAEAAAA4aWluZgAAAAAAAgAAABVpbmZlAgAAAAABAABodmMxAAAAABVpbmZlAgAAAQACAABFeGlmAAAAABppcmVmAAAAAAAAAA5jZHNjAAIAAQABAAAA5WlwcnAAAADEaXBjbwAAABNjb2xybmNseAACAAIABoAAAAAMY2xsaQDLAEAAAAAUaXNwZQAAAAAAAABAAAAAQAAAAAlpcm90AAAAABBwaXhpAAAAAAMICAgAAABwaHZjQwEDcAAAALAAAAAAAB7wAPz9+PgAAAsDoAABABdAAQwB//8DcAAAAwCwAAADAAADAB5wJKEAAQAiQgEBA3AAAAMAsAAAAwAAAwAeoBQgQcGPiHuRZVNwICBgCKIAAQAJRAHAYXLIQFMkAAAAGWlwbWEAAAAAAAAAAQABBoECAwWGhAAAACxpbG9jAAAAAEQAAAIAAQAAAAEAAAJCAAAAMAACAAAAAQAAAfYAAABMAAAAAW1kYXQAAAAAAAAAjAAAAAZFeGlmAABNTQAqAAAACAADARoABQAAAAEAAAAyARsABQAAAAEAAAA6ASgAAwAAAAEAAgAAAAAAAAAAABkAAAABAAAAGQAAAAEAAAAsKAGvovpGgXz//drP//bl+y/QCk+w2tE+RMj74l9//plE/p/9Pm4HCZqbVH4=";

const permission = { create: true, read: true, update: true, delete: true };

function key(update = true): API {
    const resource = { active: true, filter: { query: null }, property: { mode: null, key: null }, permission: { ...permission, update } };
    return {
        uuid: "c0000000-0000-4000-8000-000000000001",
        resource: null,
        resource_uuid: null,
        active: true,
        config: {
            access: { permission, admin: false, unpublished: false },
            property: { mode: "exclude", key: null },
            resource: { post: resource, project: resource }
        }
    } as unknown as API;
}

async function call(apiData: API, name: string, argument: Record<string, unknown>): Promise<{ error: boolean; text: string }> {
    const server = new McpServer({ name: "test", version: "0" });
    registerTools(server, apiData);
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    await server.connect(serverTransport);
    const client = new Client({ name: "test", version: "0" });
    await client.connect(clientTransport);
    const result = await client.callTool({ name, arguments: argument }) as { isError?: boolean; content: { text: string }[] };
    return { error: result.isError === true, text: result.content[0]?.text ?? "" };
}

const status = (code: number, reason: string) => (error: any) => error.code === code && error.reason === reason;
const everyone = () => true;

describe("the images of an item", function () {
    beforeEach(function () {
        const projectField = [
            field("project", "photo", "media"),
            field("project", "gallery", "multi_media"),
            { ...field("project", "internal", "media"), api_exclude: true },
            field("project", "banner", "media")
        ];
        seedCache({
            setting: setting({ core: { link: { root: { url: "https://example.com" } } } }),
            field: projectField,
            resource: [{ ...customResource("project"), field: projectField } as Resource],
            project: [{ uuid: R1, title: "Website", published: true }],
            page: [],
            post: [{ uuid: P1, slug: "one", title: "One", published: true }, { uuid: P2, slug: "two", title: "Two", published: false }],
            file: [
                mediaFile({ path: `/post/${P1}/cover`, name: "cover", extension: "webp" }),
                mediaFile({ path: `/post/${P2}/cover`, name: "cover", extension: "webp" }),
                mediaFile({ path: `/project/${R1}/internal`, name: "internal", extension: "webp" })
            ]
        });
    });

    afterEach(resetCache);

    it("are the cover, the avatar and the media fields", function () {
        assert.deepEqual(getImageType("post"), [{ type: "cover", multiple: false }]);
        assert.deepEqual(getImageType("project"), [
            { type: "avatar", multiple: false },
            { type: "photo", multiple: false },
            { type: "gallery", multiple: true }
        ]);
        assert.deepEqual(getImageType("member"), []);
    });

    it("are read without the fields excluded from the api", function () {
        assert.equal(getItemImage("post", P1)?.cover?.length, 1);
        assert.equal(getItemImage("project", R1), null);
        assert.equal(getCoverPath("post", P1), `/media/post/${P1}/cover/cover.webp`);
        assert.equal(getCoverPath("page", P1), null);
    });

    it("are taken by what they are, not by what they are called", async function () {
        const png = await sharp({ create: { width: 2, height: 2, channels: 3, background: "red" } }).png().toBuffer();
        assert.equal((await readImage(`data:image/jpeg;base64,${png.toString("base64")}`, everyone)).extension, "png");
        await assert.rejects(readImage(`data:image/png;base64,${Buffer.from("text").toString("base64")}`, everyone), status(422, "invalid_image"));
        await assert.rejects(readImage("data:text/html;base64,AAAA", everyone), status(422, "invalid_source"));
        // a heif like an avif, but one sharp can not read
        await assert.rejects(readImage(`data:image/heic;base64,${heic}`, everyone), status(422, "invalid_image"));
        const avif = await sharp(png).avif().toBuffer();
        assert.equal((await readImage(`data:image/avif;base64,${avif.toString("base64")}`, everyone)).extension, "avif");
    });

    it("come from no address that is not public and from no other file", async function () {
        await assert.rejects(readImage("http://169.254.169.254/latest", everyone), /not public/);
        await assert.rejects(readImage("http://localhost/a.png", everyone), status(422, "download_failed"));
        await assert.rejects(readImage("file:///etc/passwd", everyone), /only http and https/);
        await assert.rejects(readImage("/etc/passwd", everyone), status(404, "image_not_found"));
        await assert.rejects(readImage("/media/%2e%2e/%2e%2e/package.json", everyone), status(404, "image_not_found"));
    });

    it("are not copied from an item the caller may not read", async function () {
        const asked: string[] = [];
        await assert.rejects(readImage(`https://example.com/media/post/${P2}/cover/cover.webp?v=1`, function (resource, uuid) {
            asked.push(`${resource} ${uuid}`);
            return false;
        }), status(404, "image_not_found"));
        assert.deepEqual(asked, [`post ${P2}`]);
    });

    it("are set and removed by a key that may update the item it reaches", async function () {
        const missing = await call(key(), "set_item_media", { resource: "post", uuid: P2, type: "cover", source: "/assets/a.png" });
        assert.match(missing.text, /^404 not_found/);
        const type = await call(key(), "set_item_media", { resource: "post", uuid: P1, type: "avatar", source: "/assets/a.png" });
        assert.match(type.text, /^422 invalid_type/);
        const name = await call(key(), "delete_item_media", { resource: "project", uuid: R1, type: "gallery" });
        assert.match(name.text, /^422 name_missing/);
        const none = await call(key(), "delete_item_media", { resource: "project", uuid: R1, type: "photo" });
        assert.match(none.text, /^404 not_found/);
        assert.equal((await call(key(false), "set_item_media", { resource: "post", uuid: P1, type: "cover", source: "/assets/a.png" })).error, true);
    });

    it("are listed by the items the key reaches", async function () {
        const list = async function (argument: Record<string, unknown>, apiData = key()) {
            const { error, text } = await call(apiData, "list_media", argument);
            assert.equal(error, false, text);
            return JSON.parse(text);
        };
        const cover = [{ name: "cover", path: `/media/post/${P1}/cover/cover.webp` }];
        // the other post is not published, the field of the project excluded from the api
        const all = { items: [{ resource: "post", uuid: P1, media: { cover } }], total: 1, more: false };
        assert.deepEqual(await list({}), all);
        assert.deepEqual(await list({ resource: "post", type: "cover" }), all);
        assert.deepEqual(await list({}, key(false)), all);
        assert.deepEqual((await list({ offset: 1 })).items, []);
        assert.match((await call(key(), "list_media", { resource: "post", uuid: P2 })).text, /^404 not_found/);
        assert.match((await call(key(), "list_media", { uuid: P1 })).text, /^422 resource_missing/);
        assert.match((await call(key(), "list_media", { resource: "post", type: "avatar" })).text, /^422 invalid_type/);
        const without = key();
        without.config.property = { mode: "exclude", key: ["media"] } as never;
        assert.deepEqual((await list({}, without)).items, []);
    });

    it("are listed for one item with the types it has no image of", async function () {
        const list = await listItemImage({ resource: "project", uuid: R1 }, { resource: ["project"], getReachable: () => [R1] });
        assert.deepEqual(list, [{ resource: "project", uuid: R1, media: { avatar: [], photo: [], gallery: [] } }]);
    });

    it("are listed for the assistant by what the user may read, data of people only when asked for", async function () {
        const tool = coreTool.find(item => item.name === "list_media")!;
        const list = async (argument: Record<string, unknown>, can: (resource: string) => boolean) =>
            (await tool.run(argument, { kind: "user", uuid: "u", can }) as { item: { uuid: string }[] }).item.map(item => item.uuid);
        assert.deepEqual(await list({}, () => true), [P1, P2]);
        assert.deepEqual(await list({}, resource => resource !== "post"), []);
        const person = "d0000000-0000-4000-8000-000000000001";
        resetCache();
        seedCache({
            setting: setting({}),
            field: [],
            resource: [{ ...customResource("customer"), template: "member" } as Resource],
            customer: [{ uuid: person }],
            file: [mediaFile({ path: `/customer/${person}/avatar`, name: "avatar", extension: "webp" })]
        });
        assert.deepEqual(await list({}, () => true), []);
        assert.deepEqual(await list({ resource: "customer" }, () => true), [person]);
    });

    it("are shown in the plan of the assistant, the data of an upload left out", function () {
        const tool = coreTool.find(item => item.name === "set_item_media");
        assert.deepEqual(tool?.describe?.({ resource: "post", uuid: P1, type: "cover", source: "/assets/image/a.png" }), {
            text: "set an image of the post \"One\"",
            change: [{ name: "cover", value: "/assets/image/a.png" }]
        });
        assert.deepEqual(tool?.describe?.({ resource: "post", uuid: P1, type: "cover", source: "data:image/png;base64,AAAA" }), {
            text: "set an image of the post \"One\"",
            change: [{ name: "cover", value: "a new image" }]
        });
    });
});
