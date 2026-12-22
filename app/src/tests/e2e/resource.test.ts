/** what goes along when the id of a custom resource changes - see run.ts */
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import sharp from "sharp";

import type { API, Field, MemberAccess, Resource } from "@src/types/index.js";

import { boot, connection, createKey, disconnect, get, hook, reason, restoreConsole } from "./support.js";

type Item = Record<string, any> & { uuid: string };

const field = (resource: string, code: string, type: string, more: object = {}) => ({ resource, code, name: code, type, created_by: "setup", ...more });
const item = (resource: string, uuid: string) => get<Item>(resource).find(entry => entry.uuid === uuid)!;
const row = async (resource: string, uuid: string) => (await connection.query(`SELECT * FROM "${resource}" WHERE uuid = $1`, [uuid])).rows[0] as Item;
const createResource = async (code: string, fields: object[], more: object = {}) =>
    await hook["resource/create"]({ code, name: code, template: "shared", created_by: "setup", field: fields, ...more } as never);
const create = async (code: string, data: object = {}) => await hook["shared/create"]({ created_by: "setup", ...data } as never, code) as unknown as Item;
const rename = async (code: string, to: string) => await hook["resource/update"]({ ...get<Resource>("resource").find(entry => entry.code === code)!, code: to, updated_by: "setup" } as never);
const image = await sharp({ create: { width: 40, height: 40, channels: 3, background: "#336699" } }).png().toBuffer();
const addImage = (resource: string, uuid: string, type: string) =>
    hook["file/media/create-file"](image, { type, resource, uuid, extension: "png", created_by: "setup", resize: true } as never, { skip_type_check: true, source: "field" });
const media = async (resource: string) => (await connection.query<{ path: string; name: string; extension: string }>("SELECT path, name, extension FROM file WHERE split_part(path, '/', 2) = $1", [resource])).rows;

before(async function () {
    await boot();
    restoreConsole();
});

after(async function () {
    await disconnect();
    setImmediate(() => process.exit());
});

describe("the new id of a custom resource", function () {
    let uuid: string;
    let linking: string;
    let tag: string;

    it("takes along what is kept under the old one", async function () {
        await createResource("plant", [
            field("plant", "title", "text", { localize: true }), field("plant", "body", "html"), field("plant", "topic", "multi_select", { source_resource: "tag" }), field("plant", "photo", "media")
        ], { revision: true });
        await createResource("garden", [field("garden", "main", "select", { source_resource: "plant" }), field("garden", "all", "multi_select", { source_resource: "plant" })]);
        // begins alike, and has nothing to do with it
        await createResource("plantation", [field("plantation", "photo", "media")]);
        tag = (await hook["tag/create"]({ name: "Green", slug: "green", created_by: "setup" } as never) as { uuid: string }).uuid;
        uuid = (await create("plant", { title: "Rose", topic: [tag] })).uuid;
        linking = (await create("garden", { main: uuid, all: [uuid] })).uuid;
        const other = (await create("plantation")).uuid;
        await addImage("plant", uuid, "photo");
        await addImage("plantation", other, "photo");
        await hook["shared/patch"](uuid, "plant", { body: `<img src="/media/plant/${uuid}/photo/photo.webp">` }, { updated_by: "setup" });
        await connection.query("UPDATE locale SET de = 'Rose (de)' WHERE resource = 'plant'");
        const page = (await hook["page/create"]({ slug: "plants", title: "Plants", published: true, content: [{ type: "html", data: `<img src="https://localhost/media/plant/${uuid}/photo/photo.webp">` }], created_by: "setup" } as never)).uuid;
        await hook["member_access/update"]("plant", { read: { me_resource: "member" }, field: { title: { read: false } } }, { created_by: "setup" });
        await hook["member_access/update"]("garden", { read: { referenced_by: { resource: "plant", path: ["topic"] } } }, { created_by: "setup" });
        const key = await createKey();
        const closed = { ...key.config.resource.plant!, active: false };
        await connection.query("UPDATE api SET config = jsonb_set(config, '{resource,plant}', $2) WHERE uuid = $1", [key.uuid, JSON.stringify(closed)]);
        const hookUuid = crypto.randomUUID();
        await connection.query("INSERT INTO webhook (uuid, name, url, secret, event, created_by) VALUES ($1, 'test', 'https://example.com', 'x', $2, 'setup')", [hookUuid, JSON.stringify(["page.*", "plant.update", "plant.*", "plantation.create"])]);
        const count = (await media("plant")).length;
        assert.ok(count > 0);
        // rules left from a resource that is gone
        await connection.query("INSERT INTO member_access (uuid, resource, rule, created_by) VALUES (gen_random_uuid(), 'flower', '{\"read\":true}', 'setup')");

        await rename("plant", "flower");

        const cached = item("flower", uuid);
        assert.equal(cached.title, "Rose");
        assert.equal(cached.topic[0].uuid, tag);
        assert.ok(cached.body.includes(`/media/flower/${uuid}/`));
        assert.equal(get("plant").length, 0);
        assert.equal(item("garden", linking).main.uuid, uuid);
        assert.equal(item("garden", linking).all[0].uuid, uuid);
        assert.deepEqual(get<Field>("field").filter(entry => entry.source_resource === "plant" || entry.resource === "plant"), []);
        assert.equal((await connection.query("SELECT de FROM locale WHERE resource = 'flower' AND resource_uuid = $1", [uuid])).rows[0]!.de, "Rose (de)");
        assert.ok((await row("page", page)).content[0].data.includes(`localhost/media/flower/${uuid}/`));
        assert.equal((await hook["revision/list"]("flower", uuid)).length, 2);

        const { getMemberAccess, isFieldAllowed } = await import("../../scripts/member-access/rules.js");
        const { rule } = getMemberAccess("flower");
        assert.deepEqual(rule!.read, { me_resource: "member" });
        assert.equal(isFieldAllowed("flower", rule, "title", "read"), false);
        assert.deepEqual((getMemberAccess("garden").rule as MemberAccess).read, { referenced_by: { resource: "flower", path: ["topic"] } });

        const { config } = get<API>("api").find(entry => entry.uuid === key.uuid)!;
        assert.equal(config.resource.flower!.active, false);
        assert.ok(!("plant" in config.resource));
        assert.deepEqual((await row("webhook", hookUuid)).event, ["page.*", "flower.update", "flower.*", "plantation.create"]);

        const { default: file } = await import("../../scripts/file/index.js");
        const moved = await media("flower");
        assert.equal(moved.length, count);
        assert.equal((await media("plantation")).length, count);
        for (const entry of [...moved, ...await media("plantation")]) {
            await fs.access(file.utility.makePathAbsolute(`${entry.path}/${entry.name}.${entry.extension}`, "media"));
        }
    });

    it("leaves the item usable, and the old id free for a new resource", async function () {
        await hook["shared/patch"](uuid, "flower", { title: "Tulip", topic: [] }, { updated_by: "setup" });
        assert.equal(item("flower", uuid).topic ?? null, null);
        await createResource("plant", [field("plant", "title", "text")], { name: "Plants" });
        await create("plant", { title: "New" });
        const index = async (table: string) => (await connection.query("SELECT indexname FROM pg_indexes WHERE tablename = $1", [table])).rowCount;
        assert.equal(await index("plant"), await index("flower"));
    });

    it("changes nothing when it can not be taken", async function () {
        assert.match((await reason(() => rename("flower", "status")))!, /reserved/);
        assert.match((await reason(() => rename("flower", "garden")))!, /already taken/);
        // files of something else at the new place
        const { default: file } = await import("../../scripts/file/index.js");
        await fs.mkdir(file.utility.makePathAbsolute("/tree/x", "media"), { recursive: true });
        assert.ok(await reason(() => rename("flower", "tree")));
        await fs.rm(file.utility.makePathAbsolute("/tree", "media"), { recursive: true });
        assert.equal((await row("flower", uuid)).title, "Tulip");
        await fs.access(file.utility.makePathAbsolute(`/flower/${uuid}/photo/photo.webp`, "media"));
        await rename("flower", "tree");
        assert.equal(item("tree", uuid).title, "Tulip");
    });

    it("keeps the accounts of a resource on the member template", async function () {
        await createResource("customer", [], { template: "member" });
        const account = (await hook["member/create"]({ email: "ada@customer.example", first_name: "Ada", last_name: "A", active: true, created_by: "setup" } as never, "customer")).uuid;
        await connection.query("INSERT INTO two_factor (uuid, resource, resource_uuid, secret, active) VALUES (gen_random_uuid(), 'customer', $1, 'x', true)", [account]);
        await connection.query("INSERT INTO session (sid, sess, expire) VALUES ('s-1', $1, NOW() + interval '1 day')", [JSON.stringify({ issuer: { frontend: { resource: "customer", uuid: account } } })]);
        const page = (await hook["page/create"]({ slug: "by-customer", title: "By", published: true, content: [], created_by: account } as never)).uuid;
        const before = await row("page", page);
        assert.equal(before.created_by_resource, "customer");

        await rename("customer", "client");

        const { default: database } = await import("../../scripts/database/index.js");
        assert.equal(await database.two_factor.data.isActive("client", account), true);
        assert.equal((await connection.query("SELECT sess FROM session WHERE sid = 's-1'")).rows[0]!.sess.issuer.frontend.resource, "client");
        const written = await row("page", page);
        assert.equal(written.created_by_resource, "client");
        assert.deepEqual(written.updated_at, before.updated_at);
        // the triggers are on again
        await connection.query("UPDATE page SET title = 'New' WHERE uuid = $1", [page]);
        assert.ok((await row("page", page)).updated_at);
    });

    it("does not take the images of a resource along whose id begins alike when one is deleted", async function () {
        const plantation = (await media("plantation")).length;
        await createResource("plan", []);
        await addImage("plan", (await create("plan")).uuid, "photo");
        await hook["resource/delete"](get<Resource>("resource").find(entry => entry.code === "plan")!.uuid);
        assert.equal((await media("plan")).length, 0);
        assert.equal((await media("plantation")).length, plantation);
    });

    it("may hold a hyphen", async function () {
        await rename("garden", "my-garden");
        assert.equal(item("my-garden", linking).main.uuid, uuid);
        await createResource("other-garden", [field("other-garden", "title", "text")]);
        assert.equal((await create("other-garden", { title: "x" })).title, "x");
    });
});
