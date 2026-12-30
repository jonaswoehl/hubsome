/**
 * the schedule jobs run at set times (core/schedule_job/registry.ts): those of hubsome next to those of the extensions,
 * what Settings → System information lists and what a run by hand (hook `schedule_job/run`) answers. no schedule job
 * here touches the database - a schedule job of hubsome asks for its lock itself, an extension schedule job is only
 * registered. run with `npm test` after a build (`node --test` on the compiled files)
 */
import { afterEach, describe, it } from "node:test";
import assert from "node:assert/strict";

import type { CoreScheduleJob } from "@src/types/index.js";

import { clearExtensionScheduleJob, listScheduleJob, registerCoreScheduleJob, registerExtensionScheduleJob, runScheduleJob, stopScheduleJob } from "@src/scripts/core/schedule_job/registry.js";

/**
 * a schedule job of hubsome that would run once a year on its own - the tests run it by hand
 */
function core(override: Partial<CoreScheduleJob> = {}): CoreScheduleJob {
    return { code: "job", cron: "0 0 1 1 *", description: "Does a thing.", visible: true, manual: true, run: () => {}, ...override };
}

afterEach(() => stopScheduleJob());

describe("schedule list", function () {
    it("lists the schedule jobs of hubsome before those of the extensions", function () {
        registerExtensionScheduleJob("calendar", { code: "sync", cron: "@hourly", run: () => {} });
        registerCoreScheduleJob(core({ code: "publication" }));
        const all = listScheduleJob();
        assert.deepEqual(all.map(item => [item.source, item.extension, item.code]), [
            ["core", null, "publication"],
            ["extension", "calendar", "sync"]
        ]);
        assert.equal(all[0]!.cron, "0 0 1 1 *");
        assert.equal(all[0]!.manual, true);
        assert.equal(all[0]!.link, null);
        assert.equal(all[0]!.last, null);
        assert.ok(all[0]!.next_at instanceof Date);
        assert.equal(all[1]!.manual, true);
    });

    it("leaves out the housekeeping", function () {
        registerCoreScheduleJob(core({ code: "token-expiry", visible: false, manual: false }));
        assert.deepEqual(listScheduleJob(), []);
    });

    it("gives the times and the last run of a plan instead of those of its check", function () {
        const next = new Date("2027-01-01T03:00:00Z");
        const at = new Date("2026-12-22T03:00:00Z");
        registerCoreScheduleJob(core({
            code: "backup",
            manual: false,
            plan: { link: "backup/plan", getNext: () => next, getLast: () => ({ at, duration: null, status: "error", error: "target gone" }) }
        }));
        const [backup] = listScheduleJob();
        assert.equal(backup!.cron, null);
        assert.equal(backup!.link, "backup/plan");
        assert.equal(backup!.next_at, next);
        assert.deepEqual(backup!.last, { at, duration: null, status: "error", error: "target gone" });
    });

    it("keeps the schedule jobs of hubsome when those of the extensions are cleared on a boot", function () {
        registerCoreScheduleJob(core({ code: "publication" }));
        registerExtensionScheduleJob("calendar", { code: "sync", cron: "@hourly", run: () => {} });
        clearExtensionScheduleJob();
        assert.deepEqual(listScheduleJob().map(item => item.code), ["publication"]);
    });

    it("tells a schedule job of hubsome from one of an extension called core", function () {
        registerCoreScheduleJob(core({ code: "sync" }));
        registerExtensionScheduleJob("core", { code: "sync", cron: "@hourly", run: () => {} });
        assert.deepEqual(listScheduleJob().map(item => [item.source, item.extension]), [["core", null], ["extension", "core"]]);
    });
});

describe("schedule run by hand", function () {
    it("runs a schedule job of hubsome and records how it ended", async function () {
        let count = 0;
        registerCoreScheduleJob(core({ run: () => { count++; } }));
        const run = await runScheduleJob(null, "job");
        assert.equal(count, 1);
        assert.equal(run.status, "success");
        assert.equal(run.error, null);
        assert.equal(typeof run.duration, "number");
        assert.equal(listScheduleJob()[0]!.last, run);
    });

    it("throws the message of a schedule job that failed and keeps it as its last run", async function () {
        registerCoreScheduleJob(core({ run: async () => { throw new Error("disk full"); } }));
        await assert.rejects(runScheduleJob(null, "job"), { reason: "schedule_job_failed", message: "disk full" });
        assert.equal(listScheduleJob()[0]!.last?.status, "error");
        assert.equal(listScheduleJob()[0]!.last?.error, "disk full");
    });

    it("records nothing when another instance ran it", async function () {
        registerCoreScheduleJob(core({ run: () => false }));
        await assert.rejects(runScheduleJob(null, "job"), { reason: "schedule_job_running" });
        assert.equal(listScheduleJob()[0]!.last, null);
    });

    it("does not run a schedule job next to itself", async function () {
        let release: () => void = () => {};
        registerCoreScheduleJob(core({ run: () => new Promise<void>(resolve => { release = resolve; }) }));
        const first = runScheduleJob(null, "job");
        await assert.rejects(runScheduleJob(null, "job"), { reason: "schedule_job_running" });
        assert.equal(listScheduleJob()[0]!.running, true);
        release();
        assert.equal((await first).status, "success");
        assert.equal(listScheduleJob()[0]!.running, false);
    });

    it("refuses a schedule job of hubsome that is not run by hand, and the housekeeping", async function () {
        registerCoreScheduleJob(core({ code: "backup", manual: false }));
        registerCoreScheduleJob(core({ code: "token-expiry", visible: false, manual: false }));
        await assert.rejects(runScheduleJob(null, "backup"), { reason: "schedule_job_not_manual" });
        await assert.rejects(runScheduleJob(null, "token-expiry"), { reason: "not_found" });
        await assert.rejects(runScheduleJob(null, "missing"), { reason: "not_found" });
    });

    it("does not run a schedule job of hubsome for an extension of the same code", async function () {
        registerCoreScheduleJob(core({ code: "sync" }));
        await assert.rejects(runScheduleJob("calendar", "sync"), { reason: "not_found" });
    });
});
