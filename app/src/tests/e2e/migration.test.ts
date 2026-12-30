/**
 * the migration of the tables of the jobs (migrations/2026-12-30-job-table-name.ts) on the states an instance may be in:
 * with every old table, with `schedule_run` only, with none. the new tables are there already, as after a start.
 * run with `npm run test:e2e -- migration` after a build
 */
import { after, afterEach, before, describe, it } from "node:test";
import assert from "node:assert/strict";

import type { Client } from "pg";

import migration from "../../migrations/2026-12-30-job-table-name.js";
import { connectionOptions, createConnection } from "../../scripts/database/setup/connection.js";
import { migrationAll } from "../../migrations/index.js";
import { runMigrationsAutomatic } from "../../scripts/database/setup/migration.js";
import { createTable, tableExists } from "../../scripts/database/setup/initialize.js";
import scheduleJob from "../../scripts/database/schedule_job/setup.js";
import backgroundJob from "../../scripts/database/background_job/setup.js";
import backgroundTask from "../../scripts/database/background_task/setup.js";

const slot = new Date("2026-12-29T03:00:00Z");
let client: Client;

/**
 * the table `schedule_run` as versions before the change created it
 */
async function createScheduleRun(): Promise<void> {
    await createTable("schedule_run", scheduleJob.column, client);
    await client.query("INSERT INTO schedule_run (code, slot) VALUES ('calendar/sync', $1)", [slot]);
}

/**
 * the tables `job_run` and `job_run_item` as version 1.16.0 created them, with a job that waits for its second step
 */
async function createJobRun(): Promise<void> {
    await createTable("job_run", backgroundJob.column, client);
    const { background_job_uuid, ...column } = backgroundTask.column;
    await createTable("job_run_item", { ...column, run_uuid: background_job_uuid! }, client);
    await client.query("INSERT INTO job_run (uuid, code, lane, label, status, input, total, done) VALUES ('job-1', 'translate', 'ai', 'Translate', 'queued', '{\"locale\": \"de\"}', 2, 1)");
    await client.query("INSERT INTO job_run_item (run_uuid, position, status, data) VALUES ('job-1', 1, 'done', '[\"a\"]'), ('job-1', 2, 'queued', '[\"b\"]')");
}

async function count(table: string): Promise<number> {
    return Number((await client.query(`SELECT COUNT(*) FROM ${table}`)).rows[0].count);
}

describe("the migration of the tables of the jobs", function () {
    before(async () => {
        client = await createConnection(connectionOptions);
    });

    afterEach(async () => {
        await client.query("DROP TABLE IF EXISTS schedule_run, job_run, job_run_item");
        await client.query("TRUNCATE schedule_job, background_job, background_task");
    });

    after(async () => {
        await client.end();
    });

    it("moves the rows of every old table and drops it", async function () {
        await createScheduleRun();
        await createJobRun();
        await migration.run(client);
        assert.deepEqual((await client.query("SELECT code, slot FROM schedule_job")).rows, [{ code: "calendar/sync", slot }]);
        assert.deepEqual(
            (await client.query("SELECT uuid, code, status, input, total, done FROM background_job")).rows,
            [{ uuid: "job-1", code: "translate", status: "queued", input: { locale: "de" }, total: 2, done: 1 }]
        );
        assert.deepEqual(
            (await client.query("SELECT background_job_uuid, position, status, data FROM background_task ORDER BY id")).rows,
            [
                { background_job_uuid: "job-1", position: 1, status: "done", data: ["a"] },
                { background_job_uuid: "job-1", position: 2, status: "queued", data: ["b"] }
            ]
        );
        for (const table of ["schedule_run", "job_run", "job_run_item"]) {
            assert.equal(await tableExists(table, client), false, table);
        }
        // the ids go on after the moved rows
        await client.query("INSERT INTO schedule_job (code, slot) VALUES ('calendar/other', $1)", [slot]);
    });

    it("moves schedule_run on an instance that never had job_run", async function () {
        await createScheduleRun();
        await migration.run(client);
        assert.equal(await count("schedule_job"), 1);
        assert.equal(await count("background_job"), 0);
        assert.equal(await tableExists("schedule_run", client), false);
    });

    it("changes nothing without the old tables, also when it runs again", async function () {
        await createScheduleRun();
        await migration.run(client);
        await migration.run(client);
        assert.equal(await count("schedule_job"), 1);
    });

    it("keeps the row the new table has already", async function () {
        const newer = new Date("2026-12-30T03:00:00Z");
        await createScheduleRun();
        await client.query("INSERT INTO schedule_job (code, slot) VALUES ('calendar/sync', $1)", [newer]);
        await migration.run(client);
        assert.deepEqual((await client.query("SELECT slot FROM schedule_job")).rows, [{ slot: newer }]);
    });

    it("leaves a custom resource with the name of an old table alone", async function () {
        await client.query("CREATE TABLE job_run (id SERIAL, uuid VARCHAR(36), title TEXT)");
        await client.query("INSERT INTO job_run (uuid, title) VALUES ('item-1', 'Marathon')");
        await migration.run(client);
        assert.equal(await count("job_run"), 1);
        assert.equal(await count("background_job"), 0);
    });

    it("does not run again after a restore, when a table has an old name - the others do", async function () {
        const appliedAt = async () => new Map((await client.query<{ id: string; applied_at: Date }>("SELECT id, applied_at FROM migration")).rows.map(row => [row.id, row.applied_at.getTime()]));
        await createScheduleRun();
        const first = await appliedAt();
        await runMigrationsAutomatic(client, { again: true });
        const second = await appliedAt();
        assert.equal(await count("schedule_run"), 1);
        assert.equal(await count("schedule_job"), 0);
        for (const { id, mode, again } of migrationAll) {
            assert.equal(second.get(id)! > first.get(id)!, mode === "auto" && again !== false, id);
        }
    });

    it("runs on a start that did not run it yet", async function () {
        await createScheduleRun();
        await client.query("DELETE FROM migration WHERE id = $1", [migration.id]);
        await runMigrationsAutomatic(client);
        assert.equal(await count("schedule_job"), 1);
        assert.equal(await tableExists("schedule_run", client), false);
    });
});
