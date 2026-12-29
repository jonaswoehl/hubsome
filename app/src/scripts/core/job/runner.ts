import type { JobContext, JobRun, JobRunDetail, JobRunFilter, JobRunRaw, ResourceUUID } from "@types";

import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";
import { EventEmitter } from "node:events";

import * as config from "@src/config.js";
import * as boot from "@src/scripts/core/boot.js";
import { runWithDeferredRebuild } from "@src/scripts/core/cache/session.js";
import { findJob, getJob, getJobKeyAll, type JobEntry } from "@src/scripts/core/job/registry.js";
import * as data from "@src/scripts/database/job_run/data.js";
import { runWithEventContext } from "@src/scripts/hook/event/context.js";
import { StatusError, getErrorMessage } from "@src/scripts/shared/status.js";
import { create as createUuid } from "@src/scripts/shared/uuid.js";

/**
 * runs the jobs in the background (core/job/registry.ts). a job is kept in the database with its steps, so it goes on after a
 * restart, on whichever instance is there: one takes it with a lease, runs its steps one after the other and records each.
 * a step that was interrupted runs again. the jobs of a lane wait for each other, those of different lanes do not.
 *
 * they run in the process of hubsome, as the hooks and the extensions work with its caches - a step that keeps the
 * processor busy holds up the requests like any other code
 */

/** what fails every further step as well - the job pauses, and goes on where it was once that is solved */
const reasonPause = /^ai_(?:budget|instance|capability)_/;

const errorLength = 1000;

const instance = randomUUID();

/** the jobs this instance works on */
const active = new Map<ResourceUUID, { lane: string; controller: AbortController }>();

/** `change` with the raw run whenever something of a job changed on this instance */
const emitter = new EventEmitter().setMaxListeners(0);

/**
 * a job is no part of the listener or the request that started it - without this it would take on their user, their
 * member access and their deferred rebuild
 */
const runOutside = AsyncLocalStorage.snapshot();

let timer: NodeJS.Timeout | null = null;
let looking: Promise<void> | null = null;
let lookAgain = false;

export function toJobRun(run: JobRunRaw): JobRun {
    return {
        uuid: run.uuid,
        extension: run.extension,
        code: run.code,
        label: run.label,
        detail: run.detail,
        status: run.status,
        input: run.input,
        total: run.total,
        done: run.done,
        failed: run.failed,
        error: run.error,
        created_by: run.created_by,
        created_at: run.created_at,
        started_at: run.started_at,
        finished_at: run.finished_at,
        registered: findJob(run.extension, run.code) !== null
    };
}

/**
 * calls back whenever a job changed on this instance
 */
export function onJobChange(callback: (run: JobRun) => void): void {
    emitter.on("change", callback);
}

function changed(run: JobRunRaw | null): void {
    if (run) {
        emitter.emit("change", toJobRun(run));
    }
}

/**
 * queues a job - throws when there is nothing to do or the same one (code and input) did not end yet
 */
export async function startJob<Input>(
    extension: string | null,
    code: string,
    input: Input | null = null,
    options: { created_by?: ResourceUUID | null } = {}
): Promise<JobRun> {
    const { definition } = getJob(extension, code);
    const step = definition.steps ? await definition.steps(input) : [null];
    if (step.length === 0) {
        throw new StatusError(409, "job_empty", `there is nothing to do for the job ${code}`);
    }
    const run = await data.create({
        uuid: createUuid(),
        extension,
        code,
        lane: definition.lane,
        label: definition.label.slice(0, 255),
        detail: definition.detail?.(input)?.slice(0, 255) ?? null,
        input,
        created_by: options.created_by ?? null
    }, step);
    if (!run) {
        throw new StatusError(409, "job_running", `the job ${code} is queued or runs already`);
    }
    changed(run);
    look();
    return toJobRun(run);
}

export async function getJobRun(uuid: ResourceUUID): Promise<JobRun | null> {
    const run = await data.get(uuid);
    return run ? toJobRun(run) : null;
}

/**
 * a run with the results and the first errors of its steps
 */
export async function getJobRunDetail(uuid: ResourceUUID): Promise<JobRunDetail | null> {
    const run = await getJobRun(uuid);
    if (!run) {
        return null;
    }
    const [error, result] = await Promise.all([data.getStepError(uuid), data.getResult(uuid)]);
    return { ...run, step_error: error.map(item => item.error), result: result.map(item => item.result) };
}

export async function listJobRun(filter?: JobRunFilter): Promise<JobRun[]> {
    return (await data.list(filter)).map(toJobRun);
}

/**
 * the answer of a change - throws when the job is not in a state for it
 */
async function change(uuid: ResourceUUID, run: JobRunRaw | null, refused: string): Promise<JobRun> {
    if (!run) {
        throw await data.get(uuid)
            ? new StatusError(409, "job_status", refused)
            : new StatusError(404, "not_found", `there is no job with the uuid ${uuid}`);
    }
    changed(run);
    return toJobRun(run);
}

/**
 * ends a job that waits, runs or is paused - what its steps did stays
 */
export async function cancelJob(uuid: ResourceUUID): Promise<JobRun> {
    const run = await data.cancel(uuid);
    active.get(uuid)?.controller.abort();
    return await change(uuid, run, "the job ended already");
}

/**
 * has a paused job go on where it was
 */
export async function resumeJob(uuid: ResourceUUID): Promise<JobRun> {
    const run = await change(uuid, await data.resume(uuid), "the job is not paused");
    look();
    return run;
}

/**
 * runs the failed steps of a job that ended again
 */
export async function retryJob(uuid: ResourceUUID): Promise<JobRun> {
    const run = await change(uuid, await data.retry(uuid), "the job did not end or has no failed step");
    look();
    return run;
}

/**
 * resolves once a job ended or was paused - for what follows on the page it was started on. it looks into the database now
 * and then, as another instance may run it
 */
export async function waitForJob(uuid: ResourceUUID): Promise<JobRun | null> {
    const isOver = (run: JobRun | null) => !run || !["queued", "running"].includes(run.status);
    return await new Promise(function (resolve, reject) {
        const end = (run: JobRun | null) => {
            clearInterval(interval);
            emitter.off("change", listen);
            resolve(run);
        };
        const listen = (run: JobRun) => {
            if (run.uuid === uuid && isOver(run)) {
                end(run);
            }
        };
        const check = () => getJobRun(uuid).then(run => {
            if (isOver(run)) {
                end(run);
            }
        });
        const interval = setInterval(() => void check().catch(() => {}), 3000);
        emitter.on("change", listen);
        // it may have ended before it was listened to
        check().catch(error => {
            clearInterval(interval);
            emitter.off("change", listen);
            reject(error);
        });
    });
}

/**
 * a job may have been cancelled on another instance - told by its message, see core/job/notify.ts
 */
export async function checkJob(uuid: ResourceUUID): Promise<void> {
    const entry = active.get(uuid);
    if (entry && (await data.get(uuid))?.instance !== instance) {
        entry.controller.abort();
    }
}

/**
 * looks for jobs that can run - of every lane that is free
 */
function look(): void {
    // before the start (and in a script without one) jobs are only queued
    if (!timer) {
        return;
    }
    if (looking) {
        lookAgain = true;
        return;
    }
    looking = runOutside(async function () {
        // so `looking` is set before it is cleared again
        await null;
        try {
            do {
                lookAgain = false;
                // the extensions register their jobs while hubsome boots
                while (!boot.maintenanceMode) {
                    const found = await data.claim(instance, getJobKeyAll(), [...active.values()].map(item => item.lane), config.job.lease_seconds);
                    if (!found) {
                        break;
                    }
                    void work(found.run, found.interrupted);
                }
            } while (lookAgain);
        } catch (error) {
            // e.g. the database is gone for a moment - the next time tries again
            console.error("[job] unable to look for jobs", getErrorMessage(error));
        } finally {
            looking = null;
        }
    });
}

/**
 * works on a job until it ends, pauses or is taken away
 */
async function work(run: JobRunRaw, interrupted: boolean): Promise<void> {
    const controller = new AbortController();
    active.set(run.uuid, { lane: run.lane, controller });
    // a failed query is no reason to stop - the lease lasts for several of them
    const beat = setInterval(function () {
        data.prolong(run.uuid, instance, config.job.lease_seconds).then(held => {
            if (!held) {
                controller.abort();
            }
        }, () => {});
    }, config.job.heartbeat_ms);
    const name = `${run.extension ?? "core"}/${run.code}`;
    try {
        const entry = getJob(run.extension, run.code);
        changed(run);
        const reset = await data.resetStep(run.uuid);
        const end = interrupted && reset > 0 && entry.definition.resume === false
            ? { status: "paused" as const, error: "A restart interrupted a step that may not run twice." }
            : await runWithEventContext({ created_by: run.created_by ?? run.extension }, () => workStep(run, entry, controller.signal));
        if (end) {
            changed(await data.leave(run.uuid, instance, end.status, end.error));
        }
    } catch (error) {
        console.error(`[job] ${name} failed`, error);
        await data.leave(run.uuid, instance, "failed", getErrorMessage(error, errorLength)).then(changed, () => {});
    } finally {
        clearInterval(beat);
        active.delete(run.uuid);
        look();
    }
}

type JobEnd = { 
    status: "done" | "failed" | "paused"; 
    error: string | null 
};

/**
 * runs the steps that are left - null when the job was taken away (cancelled, or by another instance)
 */
async function workStep(run: JobRunRaw, { definition }: JobEntry, signal: AbortSignal): Promise<JobEnd | null> {
    const context: JobContext = { uuid: run.uuid, input: run.input, created_by: run.created_by, signal };
    let latest = run;
    let end: JobEnd | null = null;
    let over = false;
    while (!over) {
        // every write of a step would rebuild the sessions - once for a batch of them is enough
        await runWithDeferredRebuild(async function () {
            const until = Date.now() + config.job.batch_ms;
            let worked = false;
            try {
                while (Date.now() < until) {
                    if (signal.aborted) {
                        over = true;
                        return;
                    }
                    const step = await data.nextStep(run.uuid);
                    if (!step) {
                        over = true;
                        end = { status: "done", error: null };
                        return;
                    }
                    worked = true;
                    const result = await runStep(definition, step, context);
                    if (signal.aborted && "aborted" in result) {
                        await data.resetStep(run.uuid);
                        over = true;
                        return;
                    }
                    if ("pause" in result) {
                        await data.resetStep(run.uuid);
                        over = true;
                        end = { status: "paused", error: result.pause };
                        return;
                    }
                    const written = await data.endStep(run.uuid, step.position, "error" in result ? { error: result.error } : { result: "result" in result ? result.result : null });
                    if (!written || written.instance !== instance) {
                        over = true;
                        return;
                    }
                    latest = written;
                    changed(written);
                }
            } finally {
                if (worked) {
                    await definition.flush?.(run.input);
                }
            }
        });
    }
    // assigned within the callback, which the compiler does not follow
    const ended = end as JobEnd | null;
    if (ended?.status !== "done") {
        return ended;
    }
    const { total, done, failed } = latest;
    await runWithDeferredRebuild(async () => { await definition.finish?.({ ...context, total, done, failed }); });
    return { status: failed > 0 && failed === total ? "failed" : "done", error: null };
}

type StepEnd = { result: unknown } | { error: string } | { pause: string } | { aborted: true };

/**
 * runs a step, again if the job says so - and patiently when an ai is at its rate limit or away: a job is in no hurry
 */
async function runStep(definition: JobEntry["definition"], step: data.JobStep, context: JobContext): Promise<StepEnd> {
    let waited = 0;
    for (let attempt = 1; ;) {
        try {
            return { result: await definition.run(step.data, context) };
        } catch (error) {
            if (context.signal.aborted) {
                return { aborted: true };
            }
            const reason = String((error as { reason?: unknown } | null)?.reason ?? "");
            const message = getErrorMessage(error, errorLength);
            if (reasonPause.test(reason)) {
                return { pause: message };
            }
            const wait = config.job.ai_retry.attempts[reason];
            if (wait) {
                if (++waited >= wait) {
                    return { pause: message };
                }
                await sleep(config.job.ai_retry.delay_ms, context.signal);
            } else if (attempt >= (definition.attempts ?? 1)) {
                return { error: message };
            } else {
                await sleep(1000 * attempt, context.signal);
                attempt++;
            }
            if (context.signal.aborted) {
                return { aborted: true };
            }
        }
    }
}

/**
 * waits - no longer than until the signal is aborted
 */
async function sleep(time: number, signal: AbortSignal): Promise<void> {
    await new Promise<void>(function (resolve) {
        const end = () => {
            clearTimeout(timeout);
            signal.removeEventListener("abort", end);
            resolve();
        };
        const timeout = setTimeout(end, time);
        signal.addEventListener("abort", end);
    });
}

/**
 * begins to work on the jobs - on startup, once. what ran when hubsome was stopped goes on as soon as it booted
 */
export async function startRunner(): Promise<void> {
    if (timer) {
        return;
    }
    if (!config.app.cluster) {
        await data.expire().catch(error => console.error("[job] unable to take over the jobs of the last run", error));
    }
    timer = runOutside(() => setInterval(look, config.job.poll_ms));
    look();
}

/**
 * stops to look for jobs and aborts those that run, without a change of their state - for the tests, as a restart would
 */
export async function stopRunner(): Promise<void> {
    if (timer) {
        clearInterval(timer);
        timer = null;
    }
    await looking;
    for (const { controller } of active.values()) {
        controller.abort();
    }
    while (active.size > 0) {
        await new Promise(resolve => setTimeout(resolve, 10));
    }
}
