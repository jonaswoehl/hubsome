/** who created a record stays as it was when a backup is restored, the restore is an event of its own - see run.ts */
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import type { BackupDataset, Post, Role, User } from "@src/types/index.js";
import { boot, connection, disconnect, get, hook, restoreConsole } from "./support.js";

const config = await import("../../config.js");
const chat = await import("../../scripts/database/ai_chat/data.js");
const { default: issuerName } = await import("../../scripts/helper/issuer.js");

const directory = fs.mkdtempSync(path.join(os.tmpdir(), "hubsome-backup-"));
const chatUuid = crypto.randomUUID();
let author: string;
let backup: string;

/**
 * the backup as it is read from its file, with these tables only and in this order
 */
function getBackup(table: string[]): BackupDataset {
    const { meta, data } = JSON.parse(backup) as BackupDataset;
    return { meta, data: Object.fromEntries(table.map(item => [item, data[item]])) } as BackupDataset;
}

async function getPost(): Promise<Post & { created_by_resource: string | null; updated_by_resource: string | null }> {
    return (await connection.query("SELECT * FROM post WHERE slug = 'first'")).rows[0];
}

async function getEvent(): Promise<{ created_by: string | null; data: Record<string, any> }[]> {
    return (await connection.query("SELECT created_by, data FROM event WHERE resource = 'backup' AND event = 'restore' ORDER BY id")).rows;
}

before(async function () {
    // not into content/backup
    config.app.backup.path = directory;
    fs.mkdirSync(path.join(directory, "backup"));
    await boot();
    const role = get<Role>("role").find(item => item.administrator)!.uuid;
    await hook["user/create"]({ first_name: "Ada", last_name: "Author", email: "ada@example.com", active: true, role_uuid: role, created_by: "setup" } as never);
    author = get<User>("user").find(item => item.email === "ada@example.com")!.uuid;
    await hook["post/create"]({ slug: "first", title: "First", created_by: author });
    await connection.query("UPDATE post SET updated_by = $1 WHERE slug = 'first'", [author]);
    await chat.create({ uuid: chatUuid, title: "Hello", state: {}, created_by: author } as never);
    await hook["backup/create"]({ name: "test", file_uuid: "", created_by: "setup" } as never);
    backup = fs.readFileSync(path.join(directory, "backup", "test.json"), "utf8");
});

after(async function () {
    restoreConsole();
    fs.rmSync(directory, { recursive: true, force: true });
    await disconnect();
    setImmediate(() => process.exit());
});

describe("a restored backup", function () {
    it("keeps who created and changed a record", async function () {
        const { runWithEventContext } = await import("../../scripts/hook/event/context.js");
        await runWithEventContext({ created_by: author }, () => hook["backup/restore"](getBackup(["post", "ai_chat", "unit"]), { mode: "overwrite" }));
        const post = await getPost();
        assert.deepEqual([post.created_by, post.created_by_resource, post.updated_by, post.updated_by_resource], [author, "user", author, "user"]);
        assert.equal(issuerName(post.created_by, post.created_by_resource), "Ada Author");
        assert.deepEqual((await chat.list(author, 10)).map(item => item.uuid), [chatUuid]);
        const unit = await connection.query("SELECT DISTINCT created_by, created_by_resource FROM unit");
        assert.deepEqual(unit.rows, [{ created_by: "setup", created_by_resource: "system" }]);
    });

    it("records the restore", async function () {
        const event = await getEvent();
        assert.equal(event.length, 1);
        assert.equal(event[0]!.created_by, author);
        const { backup_created_at, restored, ...option } = event[0]!.data;
        assert.equal(backup_created_at, JSON.parse(backup).meta.created_at);
        assert.deepEqual(option, { mode: "overwrite", clear_timestamp: false, ignore_unknown_fields: false });
        assert.equal(restored.post, JSON.parse(backup).data.post.length);
        assert.equal(restored.ai_chat, 1);
    });

    it("counts the records it inserted only", async function () {
        await hook["backup/restore"](getBackup(["post"]), { mode: "merge" });
        assert.deepEqual((await getEvent()).at(-1)!.data.restored, {});
    });

    it("finds a user restored after the record, from a backup that does not name the kind of the issuer", async function () {
        const data = getBackup(["post", "user"]);
        for (const item of data.data.post as Record<string, unknown>[]) {
            delete item.created_by_resource;
            delete item.updated_by_resource;
        }
        await connection.query('DELETE FROM "user" WHERE uuid = $1', [author]);
        await hook["backup/restore"](data, { mode: "overwrite" });
        const post = await getPost();
        assert.deepEqual([post.created_by, post.created_by_resource, post.updated_by_resource], [author, "user", "user"]);
    });

    it("keeps an issuer this instance does not have", async function () {
        await connection.query('DELETE FROM "user" WHERE uuid = $1', [author]);
        await hook["backup/restore"](getBackup(["post"]), { mode: "overwrite" });
        const post = await getPost();
        assert.deepEqual([post.created_by, post.created_by_resource], [author, "user"]);
        assert.equal(issuerName(post.created_by, post.created_by_resource), "Benutzer (nicht mehr vorhanden)");
    });

    it("takes over a column that was renamed since", async function () {
        const data = getBackup(["ai_instance"]);
        (data.data as Record<string, unknown>).ai_instance = [{ uuid: "ai-old", code: "old", name: "Old", type: "anthropic", capability: [], purpose: ["seo"], personal_data_allow: true, created_by: "setup" }];
        await hook["backup/restore"](data, { mode: "merge" });
        const { rows } = await connection.query("SELECT capability, purpose, personal_data_allowed FROM ai_instance WHERE code = 'old'");
        assert.deepEqual(rows, [{ capability: null, purpose: ["seo"], personal_data_allowed: true }]);
    });
});
