import type { CoreSchedule, ExtensionSchedule, ScheduleRun, ScheduleStatus } from "@types";

import { CronJob, validateCronExpression } from "cron";

import * as config from "@src/config.js";
import { runWithEventContext } from "@src/scripts/hook/event/context.js";
import { claim } from "@src/scripts/database/schedule_run/data.js";
import { StatusError, getErrorMessage } from "@src/scripts/shared/status.js";
import { runExclusive } from "@src/scripts/core/cluster/exclusive.js";

/**
 * the jobs run at set times: those of hubsome (core/schedule/jobs.ts, registered once on startup) and those of the extensions
 * (registered in `init` with `utility.schedule`, cleared on every boot). a job never runs next to itself on an instance: a
 * run that takes longer than its interval skips the next one. how the last run on this instance ended is kept for
 * Settings → System information
 */

type Entry = {
    running: boolean;
    last: ScheduleRun | null;
    job: CronJob;
} & ({ source: "core"; definition: CoreSchedule } | { source: "extension"; extension: string; definition: ExtensionSchedule });

const registered = new Map<string, Entry>();

/**
 * an extension may be called `core` as well - the keys of the two never meet
 */
function getKey(extension: string | null, code: string): string {
    return extension === null ? `core:${code}` : `extension:${extension}/${code}`;
}

/**
 * the name in the log and of the lock of a job of an extension - also the code of its row in `schedule_run`
 */
function getName(entry: Entry): string {
    return entry.source === "core" ? `core/${entry.definition.code}` : `${entry.extension}/${entry.definition.code}`;
}

/**
 * the work of a job of an extension: of several instances only the first one that claims the time (`slot`) runs it, and
 * never two at once. null for a run by hand. gives whether it ran here
 */
async function runExtension(entry: Extract<Entry, { source: "extension" }>, slot: Date | null, work: () => Promise<boolean>): Promise<boolean> {
    if (slot && !await claim(getName(entry), slot)) {
        return false;
    }
    return await runExclusive(`schedule:${getName(entry)}`, async () => {
        await runWithEventContext({ created_by: entry.extension }, work);
    });
}

/**
 * runs a job and records how it ended - `slot` is the minute of the schedule, null for a run by hand. gives whether it ran
 * here, and throws when it could not start (the lock could not be asked for - e.g. the database is gone)
 */
async function run(entry: Entry, slot: Date | null): Promise<boolean> {
    if (entry.running) {
        console.warn(`[schedule] ${getName(entry)} still runs - this time is skipped`);
        return false;
    }
    entry.running = true;
    const startedAt = new Date();
    let error: unknown = null;
    /**
     * gives false when a job of hubsome left it to another instance - what the job of an extension gives is ignored
     */
    const work = async (): Promise<boolean> => {
        try {
            const result = await entry.definition.run();
            return entry.source === "extension" || result !== false;
        } catch (failure) {
            error = failure ?? "unknown error";
            console.error(`[schedule] ${getName(entry)} failed`, failure);
            return true;
        }
    };
    try {
        const ran = entry.source === "extension" ? await runExtension(entry, slot, work) : await work();
        if (ran) {
            entry.last = {
                at: startedAt,
                duration: Date.now() - startedAt.getTime(),
                status: error === null ? "success" : "error",
                error: error === null ? null : getErrorMessage(error, 500)
            };
        }
        return ran;
    } finally {
        entry.running = false;
    }
}

/** 
 * a run at one of its times - one that could not start is logged, the next time tries again 
 */
function tick(entry: Entry, slot: Date | null): void {
    run(entry, slot).catch(failure => console.error(`[schedule] ${getName(entry)} could not start`, failure));
}

function createJob(cron: string, timezone: string, onTick: () => void): CronJob {
    return CronJob.from({ cronTime: cron, timeZone: timezone, start: true, onTick });
}

/** 
 * adds a job of hubsome - on startup, once 
 */
export function registerCoreSchedule(definition: CoreSchedule): void {
    registered.get(getKey(null, definition.code))?.job.stop();
    const entry: Entry = {
        source: "core",
        definition,
        running: false,
        last: null,
        job: createJob(definition.cron, config.app.timezone, () => tick(entry, null))
    };
    registered.set(getKey(null, definition.code), entry);
}

/** 
 * adds a job of an extension - one with the same code replaces it 
 */
export function registerExtensionSchedule(extension: string, definition: ExtensionSchedule): void {
    const { code, cron, timezone } = definition ?? {};
    if (typeof code !== "string" || !/^[a-z][a-z0-9-]{0,62}$/.test(code)) {
        throw `the code of a schedule is a name of lowercase letters, digits and -, not ${code}`;
    }
    if (typeof definition.run !== "function") {
        throw `the schedule ${code} needs a function run`;
    }
    const valid = typeof cron === "string" ? validateCronExpression(cron) : { valid: false, error: null };
    if (!valid.valid) {
        throw `the schedule ${code} has no valid cron expression (${cron})${valid.error ? `: ${valid.error.message}` : ""}`;
    }
    // with seconds a job could run every second - the least is a minute
    if (cron.trim().split(/\s+/).length !== 5 && !cron.trim().startsWith("@")) {
        throw `the schedule ${code} takes a cron expression of five fields, minute to weekday`;
    }
    registered.get(getKey(extension, code))?.job.stop();
    const entry: Entry = {
        source: "extension",
        extension,
        definition,
        running: false,
        last: null,
        // the minute it runs for - the clocks of the instances and their timers are some milliseconds apart
        job: createJob(cron, timezone ?? config.app.timezone, () => tick(entry, new Date(Math.round(Date.now() / 60_000) * 60_000)))
    };
    registered.set(getKey(extension, code), entry);
}

/** 
 * removes the jobs of the extensions - those of hubsome stay 
 */
export function clearExtensionSchedule(): void {
    for (const [key, entry] of registered) {
        if (entry.source === "extension") {
            entry.job.stop();
            registered.delete(key);
        }
    }
}

/** 
 * stops and removes every job, those of hubsome as well - for the tests, whose process would not end with a timer left 
 */
export function stopSchedule(): void {
    for (const { job } of registered.values()) {
        job.stop();
    }
    registered.clear();
}

function toStatus(entry: Entry): ScheduleStatus {
    const plan = entry.source === "core" ? entry.definition.plan : undefined;
    return {
        source: entry.source,
        extension: entry.source === "extension" ? entry.extension : null,
        code: entry.definition.code,
        description: entry.definition.description ?? null,
        cron: plan ? null : entry.definition.cron,
        timezone: entry.source === "extension" ? entry.definition.timezone ?? config.app.timezone : config.app.timezone,
        next_at: plan ? plan.getNext() : entry.job.nextDate().toJSDate(),
        running: entry.running,
        manual: entry.source === "extension" || entry.definition.manual,
        link: plan?.link ?? null,
        last: plan ? plan.getLast() : entry.last
    };
}

/**
 * the jobs, those of hubsome first - without the housekeeping of hubsome that the backend does not show
 */
export function getSchedule(): ScheduleStatus[] {
    return [...registered.values()]
        .filter(entry => entry.source === "extension" || entry.definition.visible)
        .sort((a, b) => (a.source === b.source ? 0 : a.source === "core" ? -1 : 1))
        .map(toStatus);
}

/**
 * runs a job now, besides its times - resolves when it is done, throws when it failed or runs already. `extension` is
 * null for a job of hubsome
 */
export async function runSchedule(extension: string | null, code: string): Promise<ScheduleRun> {
    const entry = registered.get(getKey(extension, code));
    if (!entry || (entry.source === "core" && !entry.definition.visible)) {
        throw new StatusError(404, "not_found", extension === null ? `hubsome has no schedule ${code}` : `the extension ${extension} has no schedule ${code}`);
    }
    if (entry.source === "core" && !entry.definition.manual) {
        throw new StatusError(403, "schedule_not_manual", `the schedule ${code} is not run by hand`);
    }
    if (entry.running) {
        throw new StatusError(409, "schedule_running", `the schedule ${code} runs already`);
    }
    let ran: boolean;
    try {
        ran = await run(entry, null);
    } catch (failure) {
        console.error(`[schedule] ${getName(entry)} could not start`, failure);
        throw new StatusError(500, "schedule_failed", `the schedule ${code} could not start: ${getErrorMessage(failure, 500)}`);
    }
    if (!ran || !entry.last) {
        throw new StatusError(409, "schedule_running", `the schedule ${code} runs on another instance`);
    }
    if (entry.last.status === "error") {
        throw new StatusError(500, "schedule_failed", entry.last.error ?? "the schedule failed");
    }
    return entry.last;
}
