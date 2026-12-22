/** the versions of the items of custom resources - see run.ts */
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";

import type { Resource } from "@src/types/index.js";

import { boot, connection, disconnect, get, hook, restoreConsole } from "./support.js";

type Item = Record<string, any> & { uuid: string };

const field = (resource: string, code: string, type: string, more: object = {}) => ({ resource, code, name: code, type, created_by: "setup", ...more });
const item = (resource: string, uuid: string) => get<Item>(resource).find(entry => entry.uuid === uuid)!;
const definition = (code: string) => get<Resource>("resource").find(entry => entry.code === code)!;
const row = async (resource: string, uuid: string) => (await connection.query(`SELECT * FROM "${resource}" WHERE uuid = $1`, [uuid])).rows[0] as Item;
const count = async (resource: string) => (await connection.query("SELECT 1 FROM revision WHERE resource = $1", [resource])).rowCount;

async function createResource(code: string, more: object = {}): Promise<void> {
    await hook["resource/create"]({
        code,
        name: code,
        template: "shared",
        created_by: "setup",
        field: [field(code, "title", "text"), field(code, "body", "editor"), field(code, "author", "select", { source_resource: "page" }), field(code, "topic", "multi_select", { source_resource: "tag" })],
        ...more
    } as never);
}

const create = async (code: string, data: object = {}) => await hook["shared/create"]({ created_by: "setup", ...data } as never, code) as unknown as Item;
const update = (code: string, uuid: string, data: object) => hook["shared/patch"](uuid, code, { ...data }, { updated_by: "setup" });

before(async function () {
    await boot();
    restoreConsole();
});

after(async function () {
    await disconnect();
    setImmediate(() => process.exit());
});

describe("the versions of a custom resource", function () {
    it("are kept only when the resource is switched on, and never of accounts", async function () {
        await createResource("note");
        const { uuid } = await create("note", { title: "One" });
        await update("note", uuid, { title: "Two" });
        assert.equal(await count("note"), 0);

        await hook["resource/update"]({ ...definition("note"), revision: true, updated_by: "setup" } as never);
        await update("note", uuid, { title: "Three" });
        // the state before the first change as well
        assert.equal(await count("note"), 2);
        // online or offline alone is no version, and neither is an update that changes nothing
        await update("note", uuid, { published: true });
        await update("note", uuid, { title: "Three" });
        assert.equal(await count("note"), 2);
        // an update of the resource that does not say keeps it on
        const { revision: _revision, ...rest } = definition("note");
        await hook["resource/update"]({ ...rest, updated_by: "setup" } as never);
        assert.equal(definition("note").revision, true);

        await hook["resource/create"]({ code: "guestlist", name: "guestlist", template: "member", revision: true, created_by: "setup" } as never);
        const { isRevisionActive } = await import("../../scripts/hook/revision/shared.js");
        assert.equal(isRevisionActive("guestlist"), false);
    });

    it("bring every kind of field back", async function () {
        await createResource("story", { revision: true });
        const page = await hook["page/create"]({ slug: "author", title: "Author", published: true, content: [], created_by: "setup" } as never);
        const gone = await hook["page/create"]({ slug: "gone", title: "Gone", published: true, content: [], created_by: "setup" } as never);
        const tag = await hook["tag/create"]({ name: "News", slug: "news", created_by: "setup" } as never) as { uuid: string };
        const body = [{ type: "html", data: "<p>One</p>" }];
        const { uuid } = await create("story", { slug: "first", page_uuid: gone.uuid, title: "One", body, author: page.uuid, topic: [tag.uuid] });
        await update("story", uuid, { slug: "second", title: "Two", body: [], author: null, topic: [], published: true, page_uuid: null });
        await hook["page/delete"](gone.uuid);

        const [, first] = await hook["revision/list"]("story", uuid);
        const change = await hook["revision/compare"](first!.uuid);
        assert.deepEqual(change.map(entry => entry.key).sort(), ["author", "body", "page_uuid", "title", "topic"]);
        await hook["revision/restore"](first!.uuid, { updated_by: "setup" });

        const restored = await row("story", uuid);
        assert.equal(restored.title, "One");
        assert.equal(restored.author, page.uuid);
        assert.equal(restored.body[0].data, "<p>One</p>");
        assert.equal(item("story", uuid).topic[0].uuid, tag.uuid);
        // its address and whether it is online stay, a page that is gone is left out
        assert.equal(restored.slug, "second");
        assert.equal(restored.published, true);
        assert.equal(restored.page_uuid, null);
        assert.equal(await count("story"), 3);
    });

    it("leave the times of a page as they were", async function () {
        const published = new Date("2026-07-01T10:30:00Z");
        const { uuid } = await hook["page/create"]({ slug: "timed", title: "One", published: true, content: [], created_by: "setup" } as never);
        await hook["shared/patch"](uuid, "page", { published_at: published }, { updated_by: "setup" });
        await hook["shared/patch"](uuid, "page", { title: "Two" }, { updated_by: "setup" });
        const before = (await row("page", uuid)).published_at;
        const [, first] = await hook["revision/list"]("page", uuid);
        await hook["revision/restore"](first!.uuid, { updated_by: "setup" });
        const after = await row("page", uuid);
        assert.equal(after.title, "One");
        assert.deepEqual(after.published_at, before);
    });

    it("keep what changed while they were switched off", async function () {
        const { uuid } = await create("note", { title: "A" });
        await update("note", uuid, { title: "B" });
        await hook["resource/update"]({ ...definition("note"), revision: false, updated_by: "setup" } as never);
        await update("note", uuid, { title: "C" });
        await hook["resource/update"]({ ...definition("note"), revision: true, updated_by: "setup" } as never);
        await update("note", uuid, { title: "D" });
        const { rows } = await connection.query("SELECT data->>'title' AS title FROM revision WHERE resource_uuid = $1 ORDER BY id", [uuid]);
        assert.deepEqual(rows.map(entry => entry.title), ["A", "B", "C", "D"]);
    });

    it("follow a new id of the resource, and go with the item and the resource", async function () {
        const { uuid } = await create("note", { title: "Old" });
        await update("note", uuid, { title: "New" });
        await hook["publication/schedule"]("note", uuid, { publish_at: new Date(Date.now() + 3_600_000) }, { updated_by: "setup" });
        await hook["resource/update"]({ ...definition("note"), code: "memo", updated_by: "setup" } as never);
        assert.equal(await count("note"), 0);
        assert.equal(get<Item>("publication").find(entry => entry.resource_uuid === uuid)?.resource, "memo");
        const [, first] = await hook["revision/list"]("memo", uuid);
        await hook["revision/restore"](first!.uuid, { updated_by: "setup" });
        assert.equal((await row("memo", uuid)).title, "Old");

        await hook["shared/delete"](uuid, "memo", { event: { created_by: "setup" } } as never);
        assert.equal((await hook["revision/list"]("memo", uuid)).length, 0);
        assert.notEqual(await count("memo"), 0);
        await hook["resource/delete"](definition("memo").uuid);
        assert.equal(await count("memo"), 0);
    });
});
