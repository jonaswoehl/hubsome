/** the columns of the custom fields: dates, and what goes along when the id of a field changes - see run.ts */
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import sharp from "sharp";

import type { Field, Resource } from "@src/types/index.js";

import { boot, connection, core, disconnect, get, hook, reason, restoreConsole } from "./support.js";

type Item = Record<string, any> & { uuid: string };

const field = (resource: string, code: string, type: string, more: object = {}) => ({ resource, code, name: code, type, created_by: "setup", ...more });
const item = (resource: string, uuid: string) => get<Item>(resource).find(entry => entry.uuid === uuid)!;
const definition = (resource: string, code: string) => get<Field>("field").find(entry => entry.resource === resource && entry.code === code)!;
const row = async (resource: string, uuid: string) => (await connection.query(`SELECT * FROM "${resource}" WHERE uuid = $1`, [uuid])).rows[0] as Item;
const change = async (resource: string, code: string, data: object) => await hook["field/update"]({ ...definition(resource, code), ...data, updated_by: "setup" } as never);
const createResource = async (code: string, fields: object[], more: object = {}) =>
    await hook["resource/create"]({ code, name: code, template: "shared", created_by: "setup", field: fields, ...more } as never);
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

describe("a date field", function () {
    it("takes a date, a text with or without a zone, and nothing", async function () {
        await createResource("concert", [field("concert", "title", "text"), field("concert", "starts", "date")]);
        const { uuid } = await create("concert", { title: "A", starts: "2026-12-24T18:00:00Z" });
        const starts = async () => ((await row("concert", uuid)).starts as Date | null)?.toISOString() ?? null;
        assert.equal(await starts(), "2026-12-24T18:00:00.000Z");
        assert.equal(new Date(item("concert", uuid).starts).toISOString(), "2026-12-24T18:00:00.000Z");
        // without a zone: that of the app, or of the browser a listener was called from
        await update("concert", uuid, { starts: "2026-07-01T18:00" });
        assert.equal(await starts(), "2026-07-01T16:00:00.000Z");
        await hook["event/run"]({ timezone: "America/New_York" }, () => update("concert", uuid, { starts: "2026-07-01T18:00" }));
        assert.equal(await starts(), "2026-07-01T22:00:00.000Z");
        await update("concert", uuid, { starts: new Date("2026-01-01T00:00:00Z") });
        assert.equal(await starts(), "2026-01-01T00:00:00.000Z");
        // another field changes, the date stays
        await update("concert", uuid, { title: "B" });
        assert.equal(await starts(), "2026-01-01T00:00:00.000Z");
        assert.match((await reason(() => update("concert", uuid, { starts: "soon" })))!, /no valid date/);
        await update("concert", uuid, { starts: "" });
        assert.equal(await starts(), null);
    });

    it("comes back with a version, and is added to a resource of hubsome", async function () {
        await createResource("show", [field("show", "starts", "date")], { revision: true });
        const { uuid } = await create("show", { starts: "2026-12-24T18:00:00Z" });
        await update("show", uuid, { starts: null });
        const [, first] = await hook["revision/list"]("show", uuid);
        await hook["revision/restore"](first!.uuid, { updated_by: "setup" });
        assert.equal((await row("show", uuid)).starts.toISOString(), "2026-12-24T18:00:00.000Z");

        await hook["field/create"](field("page", "valid_until", "date") as never);
        const page = await hook["page/create"]({ slug: "dated", title: "Dated", published: true, content: [], created_by: "setup" } as never);
        await hook["shared/patch"](page.uuid, "page", { valid_until: "2026-12-24" }, { updated_by: "setup" });
        assert.equal((await row("page", page.uuid)).valid_until.toISOString(), "2026-12-23T23:00:00.000Z");
    });

    it("does not become a text, whose values its column can not hold", async function () {
        assert.match((await reason(() => change("concert", "starts", { type: "text" })))!, /create a new field/);
        assert.match((await reason(() => change("concert", "starts", { resource: "show" })))!, /can not move/);
        // a column of text holds both
        await change("concert", "title", { type: "date" });
        const { uuid } = await create("concert", { title: "2026-12-24T18:00:00Z" });
        assert.equal(new Date(item("concert", uuid).title).toISOString(), "2026-12-24T18:00:00.000Z");
        await change("concert", "title", { type: "text" });
    });
});

describe("the new id of a field", function () {
    it("takes the values, the relations, the versions and the property that names an item along", async function () {
        await createResource("letter", [
            field("letter", "title", "text", { unique: true }), field("letter", "body", "editor", { localize: true }), field("letter", "topic", "multi_select", { source_resource: "tag" }), field("letter", "note", "text")
        ], { revision: true, identifier: "title" });
        const tag = await hook["tag/create"]({ name: "Fields", slug: "fields", created_by: "setup" } as never) as { uuid: string };
        const { uuid } = await create("letter", { title: "One", body: [{ type: "html", data: "<p>Hello</p>" }], topic: [tag.uuid], note: "x" });
        await update("letter", uuid, { title: "Two" });
        await connection.query("UPDATE locale SET de = 'Hallo' WHERE resource = 'letter' AND resource_property = 'body_html'");

        await change("letter", "title", { code: "headline" });
        await change("letter", "body", { code: "story" });
        await change("letter", "topic", { code: "subject" });

        const cached = item("letter", uuid);
        assert.equal(cached.headline, "Two");
        assert.match(cached.story_html, /Hello/);
        assert.equal(cached.subject[0].uuid, tag.uuid);
        assert.ok(!("title" in cached) && !("topic" in cached));
        assert.equal(get<Resource>("resource").find(entry => entry.code === "letter")!.identifier, "headline");
        const term = (await connection.query("SELECT resource_property, de FROM locale WHERE resource = 'letter'")).rows;
        assert.deepEqual(term, [{ resource_property: "story_html", de: "Hallo" }]);

        // it can be saved, and the versions from before still come back
        await update("letter", uuid, { headline: "Three" });
        const list = await hook["revision/list"]("letter", uuid);
        assert.equal(list.length, 3);
        await hook["revision/restore"](list.at(-1)!.uuid, { updated_by: "setup" });
        assert.equal((await row("letter", uuid)).headline, "One");
        assert.equal(item("letter", uuid).subject.length, 1);
    });

    it("keeps unique, and lets it be switched off afterwards", async function () {
        assert.match((await reason(() => create("letter", { headline: "One" })))!, /unique/);
        await change("letter", "headline", { unique: false });
        await create("letter", { headline: "One" });
        await hook["field/create"](field("letter", "title", "text", { unique: true }) as never);
        await create("letter", { title: "A" });
        assert.match((await reason(() => create("letter", { title: "A" })))!, /unique/);
    });

    it("changes nothing when it can not be taken", async function () {
        await hook["page/create"]({ slug: "columns", title: "Columns", published: true, content: [], created_by: "setup" } as never);
        assert.match((await reason(() => change("page", "valid_until", { code: "title" })))!, /has a column of this name/);
        assert.match((await reason(() => change("letter", "note", { code: "headline" })))!, /already taken/);
        // the links hold 50 characters - the column renamed before it is as it was
        assert.ok(await reason(() => change("letter", "subject", { code: "s".repeat(60) })));
        assert.ok(definition("letter", "subject"));
        await create("letter", { note: "still works", subject: [] });
    });

    it("moves the images", async function () {
        await createResource("album", [field("album", "photo", "media"), field("album", "gallery", "multi_media")]);
        const { uuid } = await create("album");
        const image = await sharp({ create: { width: 40, height: 40, channels: 3, background: "#336699" } }).png().toBuffer();
        await hook["file/media/create-file"](image, { type: "photo", resource: "album", uuid, extension: "png", created_by: "setup", resize: true } as never, { skip_type_check: true, source: "field" });
        await hook["field/multi-media/create"](image, { resource: "album", resource_uuid: uuid, code: "gallery", extension: "png", created_by: "setup" });
        const files = async () => (await connection.query<{ path: string; name: string; extension: string }>("SELECT path, name, extension FROM file WHERE path LIKE '/album/%' ORDER BY path, name, extension")).rows;
        const before = await files();
        const image1 = hook["field/multi-media/get"]("album", uuid, "gallery");

        await change("album", "photo", { code: "cover_photo" });
        await change("album", "gallery", { code: "pictures" });

        const { default: file } = await import("../../scripts/file/index.js");
        const moved = await files();
        assert.equal(moved.length, before.length);
        for (const entry of moved) {
            assert.match(entry.path, /\/(cover_photo|pictures)$/);
            await fs.access(file.utility.makePathAbsolute(`${entry.path}/${entry.name}.${entry.extension}`, "media"));
        }
        assert.ok(moved.some(entry => entry.name === "cover_photo") && moved.some(entry => entry.name === "cover_photo_m"));
        assert.ok((hook["file/media/get"] as (options: object) => unknown)({ type: "cover_photo", resource: "album", resource_uuid: uuid, as: "url" }));
        assert.deepEqual(hook["field/multi-media/get"]("album", uuid, "pictures").map(entry => entry.uuid), image1.map(entry => entry.uuid));
        assert.equal(image1.length, 1);
    });

    it("has no id the media of the website have, and never replaces them", async function () {
        await createResource("shelf", [field("shelf", "photo", "media"), field("shelf", "banner", "text"), field("shelf", "icon", "media")]);
        assert.match((await reason(() => hook["field/create"](field("shelf", "favicon", "media") as never)))!, /it is reserved/);
        assert.match((await reason(() => change("shelf", "photo", { code: "custom" })))!, /it is reserved/);
        assert.match((await reason(() => change("shelf", "banner", { type: "media" })))!, /it is reserved/);
        // one from before keeps working but for its uploads, until it is renamed
        await hook["field/create"](field("shelf", "favicon", "media") as never, { identifier_unchecked: true });
        const { uuid } = await create("shelf");
        const image = await sharp({ create: { width: 40, height: 40, channels: 3, background: "#336699" } }).png().toBuffer();
        const upload = (type: string) => hook["file/media/create-file"](image, { type, resource: "shelf", uuid, extension: "png", created_by: "setup", resize: true } as never, { skip_type_check: true, source: "field" });
        const core = async () => (await connection.query("SELECT uuid FROM file WHERE path LIKE '/core/%'")).rows.length;
        const before = await core();
        assert.match((await reason(() => upload("favicon")))!, /has to be renamed/);
        assert.equal(await core(), before);
        await change("shelf", "favicon", { name: "Icon" });
        await change("shelf", "favicon", { code: "symbol" });
        await upload("symbol");
        // the favicon of the website itself is still set
        await hook["file/media/create-file"](image, { type: "favicon", extension: "png", created_by: "setup" } as never);
        assert.ok(await core() > before);
    });

    it("stays closed to members when it was", async function () {
        const { isFieldAllowed, getMemberAccess } = await import("../../scripts/member-access/rules.js");
        await createResource("report", [field("report", "secret", "text"), field("report", "owner", "select", { source_resource: "member" })]);
        await createResource("remark", [field("remark", "report", "select", { source_resource: "report" })]);
        await hook["member_access/update"]("report", { read: { path: ["owner"], equals: { me: true } }, field: { secret: { read: false } } }, { created_by: "setup" });
        await hook["member_access/update"]("remark", { read: { path: ["report", "owner"], equals: { me: true } } }, { created_by: "setup" });
        await change("report", "secret", { code: "internal" });
        await change("report", "owner", { code: "author" });
        const { rule } = getMemberAccess("report");
        assert.equal(isFieldAllowed("report", rule, "internal", "read"), false);
        assert.deepEqual(rule!.read, { path: ["author"], equals: { me: true } });
        assert.deepEqual(getMemberAccess("remark").rule!.read, { path: ["report", "author"], equals: { me: true } });
    });

    it("repairs a field whose column has another name, or none", async function () {
        const { uuid } = await create("report", { internal: "kept" });
        // what a change of the id left behind before
        await connection.query("UPDATE field SET code = 'renamed' WHERE resource = 'report' AND code = 'internal'");
        await core.cache.core.initializeResource("field");
        assert.ok(await reason(() => update("report", uuid, { renamed: "x" })));
        await change("report", "renamed", { code: "internal" });
        assert.equal(item("report", uuid).internal, "kept");
        // a date field whose column could not be created
        await connection.query("INSERT INTO field (uuid, resource, type, code, name, created_by) VALUES (gen_random_uuid(), 'report', 'date', 'due', 'due', 'setup')");
        await core.cache.core.initializeResource("field");
        await change("report", "due", {});
        await update("report", uuid, { due: "2026-12-24T18:00:00Z" });
        assert.equal((await row("report", uuid)).due.toISOString(), "2026-12-24T18:00:00.000Z");
    });
});
