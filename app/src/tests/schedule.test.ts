/**
 * the jobs run at set times (core/schedule/registry.ts): those of hubsome next to those of the extensions, what
 * Settings → System information lists and what a run by hand (hook `schedule/run`) answers. no job here touches the
 * database - a job of hubsome asks for its lock itself, an extension job is only registered.
 * run with `npm test` after a build (`node --test` on the compiled files)
 */
import { afterEach, describe, it } from "node:test";
import assert from "node:assert/strict";

import type { CoreSchedule } from "@src/types/index.js";

import { clearExtensionSchedule, getSchedule, registerCoreSchedule, registerExtensionSchedule, runSchedule, stopSchedule } from "@src/scripts/core/schedule/registry.js";

/**
 * a job of hubsome that would run once a year on its own - the tests run it by hand
 */
function core(override: Partial<CoreSchedule> = {}): CoreSchedule {
    return { code: "job", cron: "0 0 1 1 *", description: "Does a thing.", visible: true, manual: true, run: () => {}, ...override };
}

afterEach(() => stopSchedule());

describe("schedule list", function () {
    it("lists the jobs of hubsome before those of the extensions", function () {
        registerExtensionSchedule("calendar", { code: "sync", cron: "@hourly", run: () => {} });
        registerCoreSchedule(core({ code: "publication" }));
        const all = getSchedule();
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
        registerCoreSchedule(core({ code: "token-expiry", visible: false, manual: false }));
        assert.deepEqual(getSchedule(), []);
    });

    it("gives the times and the last run of a plan instead of those of its check", function () {
        const next = new Date("2027-01-01T03:00:00Z");
        const at = new Date("2026-12-22T03:00:00Z");
        registerCoreSchedule(core({
            code: "backup",
            manual: false,
            plan: { link: "backup/plan", getNext: () => next, getLast: () => ({ at, duration: null, status: "error", error: "target gone" }) }
        }));
        const [backup] = getSchedule();
        assert.equal(backup!.cron, null);
        assert.equal(backup!.link, "backup/plan");
        assert.equal(backup!.next_at, next);
        assert.deepEqual(backup!.last, { at, duration: null, status: "error", error: "target gone" });
    });

    it("keeps the jobs of hubsome when those of the extensions are cleared on a boot", function () {
        registerCoreSchedule(core({ code: "publication" }));
        registerExtensionSchedule("calendar", { code: "sync", cron: "@hourly", run: () => {} });
        clearExtensionSchedule();
        assert.deepEqual(getSchedule().map(item => item.code), ["publication"]);
    });

    it("tells a job of hubsome from one of an extension called core", function () {
        registerCoreSchedule(core({ code: "sync" }));
        registerExtensionSchedule("core", { code: "sync", cron: "@hourly", run: () => {} });
        assert.deepEqual(getSchedule().map(item => [item.source, item.extension]), [["core", null], ["extension", "core"]]);
    });
});

describe("schedule run by hand", function () {
    it("runs a job of hubsome and records how it ended", async function () {
        let count = 0;
        registerCoreSchedule(core({ run: () => { count++; } }));
        const run = await runSchedule(null, "job");
        assert.equal(count, 1);
        assert.equal(run.status, "success");
        assert.equal(run.error, null);
        assert.equal(typeof run.duration, "number");
        assert.equal(getSchedule()[0]!.last, run);
    });

    it("throws the message of a job that failed and keeps it as its last run", async function () {
        registerCoreSchedule(core({ run: async () => { throw new Error("disk full"); } }));
        await assert.rejects(runSchedule(null, "job"), { reason: "schedule_failed", message: "disk full" });
        assert.equal(getSchedule()[0]!.last?.status, "error");
        assert.equal(getSchedule()[0]!.last?.error, "disk full");
    });

    it("records nothing when another instance ran it", async function () {
        registerCoreSchedule(core({ run: () => false }));
        await assert.rejects(runSchedule(null, "job"), { reason: "schedule_running" });
        assert.equal(getSchedule()[0]!.last, null);
    });

    it("does not run a job next to itself", async function () {
        let release: () => void = () => {};
        registerCoreSchedule(core({ run: () => new Promise<void>(resolve => { release = resolve; }) }));
        const first = runSchedule(null, "job");
        await assert.rejects(runSchedule(null, "job"), { reason: "schedule_running" });
        assert.equal(getSchedule()[0]!.running, true);
        release();
        assert.equal((await first).status, "success");
        assert.equal(getSchedule()[0]!.running, false);
    });

    it("refuses a job of hubsome that is not run by hand, and the housekeeping", async function () {
        registerCoreSchedule(core({ code: "backup", manual: false }));
        registerCoreSchedule(core({ code: "token-expiry", visible: false, manual: false }));
        await assert.rejects(runSchedule(null, "backup"), { reason: "schedule_not_manual" });
        await assert.rejects(runSchedule(null, "token-expiry"), { reason: "not_found" });
        await assert.rejects(runSchedule(null, "missing"), { reason: "not_found" });
    });

    it("does not run a job of hubsome for an extension of the same code", async function () {
        registerCoreSchedule(core({ code: "sync" }));
        await assert.rejects(runSchedule("calendar", "sync"), { reason: "not_found" });
    });
});
