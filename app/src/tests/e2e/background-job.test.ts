/**
 * the background jobs: their tasks are kept in the database, so a restart or another instance goes on with them
 */
import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

import type { ExtensionBackgroundJob, BackgroundJob } from "@src/types/index.js";
import { boot, connection, core, disconnect, get, hook, reason, restoreConsole } from "./support.js";

const { registerCoreBackgroundJobAll } = await import("../../scripts/core/background_job/jobs.js");
const { registerExtensionBackgroundJob, clearExtensionBackgroundJob } = await import("../../scripts/core/background_job/registry.js");
const { startRunner, stopRunner, waitForBackgroundJob } = await import("../../scripts/core/background_job/runner.js");
const { processUpload } = await import("../../scripts/file/upload.js");
const { getTranslationTask, translateTask } = await import("../../scripts/ai/feature/translate.js");
const { makePathAbsolute } = await import("../../scripts/file/utility.js");
const { app, performance: performanceConfig } = await import("../../config.js");

const extension = "test";
const pause = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
const register = <I, S>(definition: Partial<ExtensionBackgroundJob<I, S>> & Pick<ExtensionBackgroundJob<I, S>, "code" | "run">) =>
    registerExtensionBackgroundJob<I, S>(extension, { label: definition.code, ...definition });
const start = (code: string, input?: unknown) => hook["background_job/start"](extension, code, input, { created_by: null });
const getDetail = async (uuid: string) => (await hook["background_job/get"](uuid))!;

async function until(condition: () => boolean | Promise<boolean>, what: string): Promise<void> {
    for (let attempt = 0; attempt < 500; attempt++) {
        if (await condition()) {
            return;
        }
        await pause(10);
    }
    assert.fail(`${what} - not within 5 seconds`);
}

before(async function () {
    await boot();
    restoreConsole();
    registerCoreBackgroundJobAll();
    await startRunner();
});

beforeEach(async function () {
    clearExtensionBackgroundJob();
    await startRunner();
});

after(async function () {
    await stopRunner();
    await disconnect();
    setImmediate(() => process.exit());
});

describe("a background job", function () {
    it("runs its tasks one after the other and keeps what they give", async function () {
        const seen: number[] = [];
        let finished: unknown = null;
        register<{ to: number }, number>({
            code: "count",
            tasks: ({ to }) => Array.from({ length: to }, (_, index) => index),
            run: task => {
                seen.push(task);
                return task * 2;
            },
            finish: ({ total, done, failed }) => { finished = { total, done, failed }; }
        });
        const backgroundJob = await start("count", { to: 4 });
        assert.equal(backgroundJob.status, "queued");
        assert.equal((await waitForBackgroundJob(backgroundJob.uuid))?.status, "done");
        assert.deepEqual(seen, [0, 1, 2, 3]);
        assert.deepEqual((await getDetail(backgroundJob.uuid)).result, [0, 2, 4, 6]);
        assert.deepEqual(finished, { total: 4, done: 4, failed: 0 });
    });

    it("goes on after a task that failed, and runs only that one again", async function () {
        let broken = true;
        const seen: number[] = [];
        register<null, number>({
            code: "broken",
            tasks: () => [1, 2, 3],
            run: task => {
                seen.push(task);
                if (task === 2 && broken) {
                    throw "no luck";
                }
            }
        });
        const { uuid } = await start("broken");
        const backgroundJob = await waitForBackgroundJob(uuid) as BackgroundJob;
        assert.deepEqual([backgroundJob.status, backgroundJob.done, backgroundJob.failed], ["done", 3, 1]);
        assert.deepEqual((await getDetail(uuid)).task_error, ["no luck"]);
        broken = false;
        await hook["background_job/retry"](uuid);
        const again = await waitForBackgroundJob(uuid) as BackgroundJob;
        assert.deepEqual([again.status, again.done, again.failed], ["done", 3, 0]);
        assert.deepEqual(seen, [1, 2, 3, 2]);
    });

    it("is not started twice, nor without anything to do", async function () {
        let release = () => {};
        register<{ key: number }, null>({ code: "once", run: () => new Promise<void>(resolve => { release = resolve; }) });
        register<null, null>({ code: "nothing", tasks: () => [], run: () => {} });
        const { uuid } = await start("once", { key: 1 });
        assert.equal(await reason(() => start("once", { key: 1 })), "background_job_running");
        assert.equal(await reason(() => start("nothing")), "background_job_empty");
        assert.equal(await reason(() => start("unknown")), "not_found");
        await until(async () => (await getDetail(uuid)).status === "running", "it runs");
        release();
        await waitForBackgroundJob(uuid);
    });

    it("is cancelled while a task runs, whose signal tells it", async function () {
        const seen: number[] = [];
        register<null, number>({
            code: "long",
            tasks: () => [1, 2, 3],
            run: async (task, { signal }) => {
                seen.push(task);
                await new Promise((_resolve, reject) => signal.addEventListener("abort", () => reject(new Error("aborted"))));
            }
        });
        const { uuid } = await start("long");
        await until(() => seen.length === 1, "it runs");
        assert.equal((await hook["background_job/cancel"](uuid)).status, "cancelled");
        await pause(100);
        assert.deepEqual(seen, [1]);
        const backgroundJob = await getDetail(uuid);
        assert.deepEqual([backgroundJob.status, backgroundJob.failed], ["cancelled", 0]);
        assert.equal(await reason(() => hook["background_job/cancel"](uuid)), "background_job_status");
    });

    it("pauses when the budget of the ai is used up, and goes on when told to", async function () {
        let budget = false;
        register<null, number>({
            code: "budget",
            tasks: () => [1, 2],
            run: task => {
                if (task === 2 && !budget) {
                    throw Object.assign(new Error("the budget is used up"), { reason: "ai_budget_exceeded" });
                }
            }
        });
        const { uuid } = await start("budget");
        const backgroundJob = await waitForBackgroundJob(uuid) as BackgroundJob;
        assert.deepEqual([backgroundJob.status, backgroundJob.done, backgroundJob.failed, backgroundJob.error], ["paused", 1, 0, "the budget is used up"]);
        budget = true;
        await hook["background_job/resume"](uuid);
        assert.equal((await waitForBackgroundJob(uuid))?.status, "done");
    });
});

describe("a restart", function () {
    /** a background job whose second task hangs until it is stopped, once */
    function registerHanging(definition: { resume?: boolean } = {}): number[] {
        const seen: number[] = [];
        register<null, number>({
            code: "hang",
            ...definition,
            tasks: () => [1, 2, 3],
            run: async (task, { signal }) => {
                seen.push(task);
                if (seen.length === 2) {
                    await new Promise((_resolve, reject) => signal.addEventListener("abort", () => reject(new Error("aborted"))));
                }
            }
        });
        return seen;
    }

    /** as if the process was killed during the task: nothing was written on the way out */
    const kill = (uuid: string) => connection.query("UPDATE background_task SET status = 'running' WHERE background_job_uuid = $1 AND position = 2", [uuid]);

    it("has a background job go on with the task it was interrupted in", async function () {
        const seen = registerHanging();
        const { uuid } = await start("hang");
        await until(() => seen.length === 2, "the second task runs");
        await stopRunner();
        await kill(uuid);
        assert.equal((await getDetail(uuid)).status, "running");
        await startRunner();
        assert.equal((await waitForBackgroundJob(uuid))?.status, "done");
        assert.deepEqual(seen, [1, 2, 2, 3]);
    });

    it("pauses a background job whose tasks may not run twice", async function () {
        const seen = registerHanging({ resume: false });
        const { uuid } = await start("hang");
        await until(() => seen.length === 2, "the second task runs");
        await stopRunner();
        await kill(uuid);
        await startRunner();
        const backgroundJob = await waitForBackgroundJob(uuid) as BackgroundJob;
        assert.equal(backgroundJob.status, "paused");
        assert.deepEqual(seen, [1, 2]);
        await hook["background_job/resume"](uuid);
        assert.equal((await waitForBackgroundJob(uuid))?.status, "done");
    });
});

describe("several instances", function () {
    it("leave a background job to the one that holds it, and take it over once that one is gone", async function () {
        const data = await import("../../scripts/database/background_job/data.js");
        await stopRunner();
        register<null, number>({ code: "shared", tasks: () => [1, 2], run: () => {} });
        const { uuid } = await start("shared");
        const key = [`${extension}/shared`];
        const claimed = await Promise.all(["a", "b", "c"].map(item => data.claim(item, key, [], 60)));
        assert.equal(claimed.filter(Boolean).length, 1);
        const holder = claimed.find(Boolean)!.backgroundJob.instance!;
        const other = holder === "a" ? "b" : "a";
        assert.equal(await data.claim(other, key, [], 60), null);
        await connection.query("UPDATE background_job SET lease_until = lease_until - interval '2 minutes' WHERE uuid = $1", [uuid]);
        const taken = await data.claim(other, key, [], 60);
        assert.equal(taken?.backgroundJob.uuid, uuid);
        assert.equal(taken?.interrupted, true);
        // the first one notices with its next sign of life
        assert.equal(await data.prolong(uuid, holder, 60), false);
        assert.equal(await data.prolong(uuid, other, 60), true);
        await data.cancel(uuid);
    });
});

describe("the retention", function () {
    it("deletes the background jobs that ended long ago with their tasks, and leaves the tasks of every other one", async function () {
        const data = await import("../../scripts/database/background_job/data.js");
        const count = async (table: string, column: string, uuid: string) =>
            (await connection.query(`SELECT 1 FROM ${table} WHERE ${column} = $1`, [uuid])).rowCount;
        register<null, number>({ code: "old", tasks: () => [1, 2], run: () => {} });
        register<null, number>({ code: "recent", tasks: () => [1, 2], run: () => {} });
        register<null, number>({ code: "open", tasks: () => [1, 2], run: () => {} });
        const old = await start("old");
        const recent = await start("recent");
        await waitForBackgroundJob(old.uuid);
        await waitForBackgroundJob(recent.uuid);
        await stopRunner();
        const open = await start("open");
        await connection.query("UPDATE background_job SET finished_at = finished_at - interval '8 days' WHERE uuid = $1", [old.uuid]);

        assert.equal(await data.removeOlderThan(7), 1);
        assert.equal(await count("background_job", "uuid", old.uuid), 0);
        assert.equal(await count("background_task", "background_job_uuid", old.uuid), 0);
        for (const { uuid } of [recent, open]) {
            assert.equal(await count("background_job", "uuid", uuid), 1);
            assert.equal(await count("background_task", "background_job_uuid", uuid), 2);
        }
        await data.cancel(open.uuid);
    });
});

describe("a background job of hubsome", function () {
    it("does not translate over what somebody wrote meanwhile", async function () {
        const german = get<{ uuid: string; locale: string }>("country").find(item => item.locale === "de")!.uuid;
        const english = get<{ uuid: string; locale: string }>("country").find(item => item.locale === "en")!.uuid;
        await connection.query("ALTER TABLE locale ADD COLUMN IF NOT EXISTS en text");
        await connection.query("UPDATE setting SET data = jsonb_set(data, '{available}', $1::jsonb) WHERE kind = 'core' AND type = 'language'", [JSON.stringify([english, german])]);
        await connection.query("INSERT INTO locale (uuid, en) SELECT gen_random_uuid(), 'Term ' || i FROM generate_series(1, 3) i");
        await core.cache.core.initializeResource("setting" as never);
        await core.cache.core.initializeResource("locale");
        const [task] = getTranslationTask("de");
        const term = get<{ uuid: string; en: string }>("locale").filter(item => task!.includes(item.uuid));
        const byHand = term.find(item => item.en === "Term 2")!;
        const http = await import("node:http");
        const server = http.createServer(async (req, res) => {
            const chunk: Buffer[] = [];
            for await (const item of req) {
                chunk.push(item as Buffer);
            }
            const prompt = String(JSON.parse(Buffer.concat(chunk).toString()).messages.at(-1).content);
            const text = JSON.parse(prompt.slice(prompt.lastIndexOf("\n[") + 1)) as { id: string; text: string }[];
            // while the ai thinks, somebody translates one of the terms
            await hook["locale/update"]([{ uuid: byHand.uuid, locale: "de", value: "Von Hand" }] as never);
            res.setHeader("content-type", "application/json");
            res.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ translation: text.map(item => ({ id: item.id, text: `KI ${item.text}` })) }) } }], usage: {} }));
        }).listen(0);
        await new Promise(resolve => server.once("listening", resolve));
        const { port } = server.address() as { port: number };
        await hook["ai_instance/create"]({ code: "test", name: "Test", type: "openai_compatible", base_url: `http://127.0.0.1:${port}/v1`, model: "test", active: true, created_by: "setup" } as never);
        assert.equal(await translateTask(task!, "de", {}), task!.length - 1);
        server.close();
        const { rows } = await connection.query<{ de: string }>("SELECT de FROM locale WHERE en LIKE 'Term %' ORDER BY en");
        assert.deepEqual(rows.map(item => item.de), ["KI Term 1", "Von Hand", "KI Term 3"]);
    });

    it("takes in an uploaded file, and keeps one it could not for another try", async function () {
        const user = crypto.randomUUID();
        const upload = (name: string) => processUpload(Buffer.from("text"), "note.txt", { kind: "file", data: { name, extension: "txt", path: "/", kind: "file", type: "file", created_by: user } as never }, user);
        const backgroundJob = await upload(`note-${user.slice(0, 6)}`);
        assert.equal(backgroundJob?.status, "done", backgroundJob?.error ?? "");
        const [uuid] = (await getDetail(backgroundJob!.uuid)).result;
        const file = get<{ uuid: string; name: string }>("file").find(item => item.uuid === uuid);
        assert.equal(file?.name, `note-${user.slice(0, 6)}`);
        await fs.rm(makePathAbsolute(`/note-${user.slice(0, 6)}.txt`, "file"), { force: true });
        const refused = await upload("../outside");
        assert.equal(refused?.status, "failed");
        const left = await fs.readdir(path.join(app.temporary.path_absolute, "upload"));
        assert.ok(left.includes(refused!.input.file));
        await fs.rm(path.join(app.temporary.path_absolute, "upload", refused!.input.file));
    });

    it("imports the rows of a file, whichever of them fail", async function () {
        const { importQueue } = await import("../../scripts/hook/import/resource/validate.js");
        const uuid = [crypto.randomUUID(), crypto.randomUUID()];
        const importUuid = crypto.randomUUID();
        importQueue.set(importUuid, {
            uuid: importUuid,
            resource: "page",
            column: ["uuid", "slug", "title"],
            data: [
                { uuid: uuid[0], slug: "import-one", title: "One", content: null, created_by: "import" },
                { uuid: crypto.randomUUID(), title: "Without a slug", created_by: "import" },
                { uuid: uuid[1], slug: "import-two", title: "Two", content: null, created_by: "import" }
            ]
        } as never);
        const { uuid: backgroundJobUuid } = await hook["background_job/start"](null, "import", { resource: "page", import_uuid: importUuid }, { created_by: null });
        const backgroundJob = await waitForBackgroundJob(backgroundJobUuid) as BackgroundJob;
        assert.deepEqual([backgroundJob.status, backgroundJob.done, backgroundJob.failed], ["done", 3, 1], JSON.stringify((await getDetail(backgroundJobUuid)).task_error));
        // the pages are in the cache, which the website reads
        assert.deepEqual(uuid.map(item => get<{ uuid: string; title: string }>("page").find(page => page.uuid === item)?.title), ["One", "Two"]);
    });

    it("makes a backup, without the background jobs in it", async function () {
        const name = `background-job-test-${crypto.randomUUID().slice(0, 6)}`;
        const { uuid } = await hook["background_job/start"](null, "backup", { name }, { created_by: null });
        const backgroundJob = await waitForBackgroundJob(uuid) as BackgroundJob;
        const file = makePathAbsolute(`/${name}.json`, "backup");
        try {
            assert.equal(backgroundJob.status, "done", backgroundJob.error ?? JSON.stringify((await getDetail(uuid)).task_error));
            const content = await fs.readFile(file, "utf-8");
            assert.ok(content.includes('"page"'));
            assert.equal(content.includes('"background_job"'), false);
        } finally {
            await fs.rm(file, { force: true });
        }
    });

    it("rebuilds the sessions without holding up the requests", async function (t) {
        const session = core.cache.session.cache.frontend;
        await connection.query("INSERT INTO page (uuid, slug, title, published, created_by) SELECT gen_random_uuid(), 'many-' || i, 'Many ' || i, true, 'setup' FROM generate_series(1, 500) i");
        await core.cache.core.initializeResource("page");
        const guest = (await connection.query<{ uuid: string }>("INSERT INTO guest (uuid, session_id) SELECT gen_random_uuid(), 'many-' || i FROM generate_series(1, 300) i RETURNING uuid")).rows;
        await core.cache.core.initializeResource("guest");
        guest.forEach(({ uuid }, index) => session.set(`many-${index}` as never, { connection: { request: { locale: "de", query: {} } }, session: { issuer: { frontend: { resource: "guest", uuid } }, guest: { uuid } } } as never));
        // a fast computer is done within the time it works in one go
        const slice = performanceConfig.session_rebuild_slice_ms;
        t.after(() => performanceConfig.session_rebuild_slice_ms = slice);
        performanceConfig.session_rebuild_slice_ms = 0;
        let turn = 0;
        const timer = setInterval(() => turn++, 1);
        await core.cache.session.rebuild();
        clearInterval(timer);
        assert.ok(turn > 0, "nothing else ran while the sessions were rebuilt");
        assert.ok(guest.every((_item, index) => session.get(`many-${index}` as never)?.site), "every session was rebuilt");
        guest.forEach((_item, index) => session.delete(`many-${index}` as never));
    });

    it("rebuilds a cache", async function () {
        const cache = await hook["background_job/start"](null, "cache", { resource: "page" }, { created_by: null });
        assert.equal((await waitForBackgroundJob(cache.uuid))?.status, "done");
    });
});
