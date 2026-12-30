import type { BackgroundJobContext, BackgroundJob, BackgroundJobDetail, BackgroundJobFilter, BackgroundJobRaw, ResourceUUID } from "@types";

import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";
import { EventEmitter } from "node:events";

import * as config from "@src/config.js";
import * as boot from "@src/scripts/core/boot.js";
import { runWithDeferredRebuild } from "@src/scripts/core/cache/session.js";
import { findBackgroundJobEntry, getBackgroundJobEntry, getBackgroundJobKeyAll, type BackgroundJobEntry } from "@src/scripts/core/background_job/registry.js";
import * as data from "@src/scripts/database/background_job/data.js";
import { runWithEventContext } from "@src/scripts/hook/event/context.js";
import { StatusError, getErrorMessage } from "@src/scripts/shared/status.js";
import { create as createUuid } from "@src/scripts/shared/uuid.js";

/**
 * runs the background jobs (core/background_job/registry.ts). a background job is kept in the database with its tasks,
 * so it goes on after a restart, on whichever instance is there: one takes it with a lease, runs its tasks one after
 * the other and records each. a task that was interrupted runs again. the background jobs of a lane wait for each
 * other, those of different lanes do not.
 *
 * they run in the process of hubsome, as the hooks and the extensions work with its caches - a task that keeps the
 * processor busy holds up the requests like any other code
 */

/** what fails every further task as well - the background job pauses, and goes on where it was once that is solved */
const reasonPause = /^ai_(?:budget|instance|capability)_/;

const errorLength = 1000;

const instance = randomUUID();

/** the background jobs this instance works on */
const active = new Map<ResourceUUID, { lane: string; controller: AbortController }>();

/** `change` with the raw background job whenever something of a background job changed on this instance */
const emitter = new EventEmitter().setMaxListeners(0);

/**
 * a background job is no part of the listener or the request that started it - without this it would take on their
 * user, their member access and their deferred rebuild
 */
const runOutside = AsyncLocalStorage.snapshot();

let timer: NodeJS.Timeout | null = null;
let looking: Promise<void> | null = null;
let lookAgain = false;

export function toBackgroundJob(backgroundJob: BackgroundJobRaw): BackgroundJob {
    return {
        uuid: backgroundJob.uuid,
        extension: backgroundJob.extension,
        code: backgroundJob.code,
        label: backgroundJob.label,
        detail: backgroundJob.detail,
        status: backgroundJob.status,
        input: backgroundJob.input,
        total: backgroundJob.total,
        done: backgroundJob.done,
        failed: backgroundJob.failed,
        error: backgroundJob.error,
        created_by: backgroundJob.created_by,
        created_at: backgroundJob.created_at,
        started_at: backgroundJob.started_at,
        finished_at: backgroundJob.finished_at,
        registered: findBackgroundJobEntry(backgroundJob.extension, backgroundJob.code) !== null
    };
}

/**
 * calls back whenever a background job changed on this instance
 */
export function onBackgroundJobChange(callback: (backgroundJob: BackgroundJob) => void): void {
    emitter.on("change", callback);
}

function changed(backgroundJob: BackgroundJobRaw | null): void {
    if (backgroundJob) {
        emitter.emit("change", toBackgroundJob(backgroundJob));
    }
}

/**
 * queues a background job - throws when there is nothing to do or the same one (code and input) did not end yet
 */
export async function startBackgroundJob<Input>(
    extension: string | null,
    code: string,
    input: Input | null = null,
    options: { created_by?: ResourceUUID | null } = {}
): Promise<BackgroundJob> {
    const { definition } = getBackgroundJobEntry(extension, code);
    const task = definition.tasks ? await definition.tasks(input) : [null];
    if (task.length === 0) {
        throw new StatusError(409, "background_job_empty", `there is nothing to do for the background job ${code}`);
    }
    const backgroundJob = await data.create({
        uuid: createUuid(),
        extension,
        code,
        lane: definition.lane,
        label: definition.label.slice(0, 255),
        detail: definition.detail?.(input)?.slice(0, 255) ?? null,
        input,
        created_by: options.created_by ?? null
    }, task);
    if (!backgroundJob) {
        throw new StatusError(409, "background_job_running", `the background job ${code} is queued or runs already`);
    }
    changed(backgroundJob);
    look();
    return toBackgroundJob(backgroundJob);
}

export async function getBackgroundJob(uuid: ResourceUUID): Promise<BackgroundJob | null> {
    const backgroundJob = await data.get(uuid);
    return backgroundJob ? toBackgroundJob(backgroundJob) : null;
}

/**
 * a background job with the results and the first errors of its tasks
 */
export async function getBackgroundJobDetail(uuid: ResourceUUID): Promise<BackgroundJobDetail | null> {
    const backgroundJob = await getBackgroundJob(uuid);
    if (!backgroundJob) {
        return null;
    }
    const [error, result] = await Promise.all([data.getTaskError(uuid), data.getResult(uuid)]);
    return { ...backgroundJob, task_error: error.map(item => item.error), result: result.map(item => item.result) };
}

export async function listBackgroundJob(filter?: BackgroundJobFilter): Promise<BackgroundJob[]> {
    return (await data.list(filter)).map(toBackgroundJob);
}

/**
 * the answer of a change - throws when the background job is not in a state for it
 */
async function change(uuid: ResourceUUID, backgroundJob: BackgroundJobRaw | null, refused: string): Promise<BackgroundJob> {
    if (!backgroundJob) {
        throw await data.get(uuid)
            ? new StatusError(409, "background_job_status", refused)
            : new StatusError(404, "not_found", `there is no background job with the uuid ${uuid}`);
    }
    changed(backgroundJob);
    return toBackgroundJob(backgroundJob);
}

/**
 * ends a background job that waits, runs or is paused - what its tasks did stays
 */
export async function cancelBackgroundJob(uuid: ResourceUUID): Promise<BackgroundJob> {
    const backgroundJob = await data.cancel(uuid);
    active.get(uuid)?.controller.abort();
    return await change(uuid, backgroundJob, "the background job ended already");
}

/**
 * has a paused background job go on where it was
 */
export async function resumeBackgroundJob(uuid: ResourceUUID): Promise<BackgroundJob> {
    const backgroundJob = await change(uuid, await data.resume(uuid), "the background job is not paused");
    look();
    return backgroundJob;
}

/**
 * runs the failed tasks of a background job that ended again
 */
export async function retryBackgroundJob(uuid: ResourceUUID): Promise<BackgroundJob> {
    const backgroundJob = await change(uuid, await data.retry(uuid), "the background job did not end or has no failed task");
    look();
    return backgroundJob;
}

/**
 * resolves once a background job ended or was paused - for what follows on the page it was started on. it looks into
 * the database now and then, as another instance may run it
 */
export async function waitForBackgroundJob(uuid: ResourceUUID): Promise<BackgroundJob | null> {
    const isOver = (backgroundJob: BackgroundJob | null) => !backgroundJob || !["queued", "running"].includes(backgroundJob.status);
    return await new Promise(function (resolve, reject) {
        const end = (backgroundJob: BackgroundJob | null) => {
            clearInterval(interval);
            emitter.off("change", listen);
            resolve(backgroundJob);
        };
        const listen = (backgroundJob: BackgroundJob) => {
            if (backgroundJob.uuid === uuid && isOver(backgroundJob)) {
                end(backgroundJob);
            }
        };
        const check = () => getBackgroundJob(uuid).then(backgroundJob => {
            if (isOver(backgroundJob)) {
                end(backgroundJob);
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
 * a background job may have been cancelled on another instance - told by its message, see core/background_job/notify.ts
 */
export async function checkBackgroundJob(uuid: ResourceUUID): Promise<void> {
    const entry = active.get(uuid);
    if (entry && (await data.get(uuid))?.instance !== instance) {
        entry.controller.abort();
    }
}

/**
 * looks for background jobs that can run - of every lane that is free
 */
function look(): void {
    // before the start (and in a script without one) background jobs are only queued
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
                // the extensions register their background jobs while hubsome boots
                while (!boot.maintenanceMode) {
                    const found = await data.claim(instance, getBackgroundJobKeyAll(), [...active.values()].map(item => item.lane), config.background_job.lease_seconds);
                    if (!found) {
                        break;
                    }
                    void work(found.backgroundJob, found.interrupted);
                }
            } while (lookAgain);
        } catch (error) {
            // e.g. the database is gone for a moment - the next time tries again
            console.error("[background_job] unable to look for background jobs", getErrorMessage(error));
        } finally {
            looking = null;
        }
    });
}

/**
 * works on a background job until it ends, pauses or is taken away
 */
async function work(backgroundJob: BackgroundJobRaw, interrupted: boolean): Promise<void> {
    const controller = new AbortController();
    active.set(backgroundJob.uuid, { lane: backgroundJob.lane, controller });
    // a failed query is no reason to stop - the lease lasts for several of them
    const beat = setInterval(function () {
        data.prolong(backgroundJob.uuid, instance, config.background_job.lease_seconds).then(held => {
            if (!held) {
                controller.abort();
            }
        }, () => {});
    }, config.background_job.heartbeat_ms);
    const name = `${backgroundJob.extension ?? "core"}/${backgroundJob.code}`;
    try {
        const entry = getBackgroundJobEntry(backgroundJob.extension, backgroundJob.code);
        changed(backgroundJob);
        const reset = await data.resetTask(backgroundJob.uuid);
        const end = interrupted && reset > 0 && entry.definition.resume === false
            ? { status: "paused" as const, error: "A restart interrupted a task that may not run twice." }
            : await runWithEventContext({ created_by: backgroundJob.created_by ?? backgroundJob.extension }, () => workTask(backgroundJob, entry, controller.signal));
        if (end) {
            changed(await data.leave(backgroundJob.uuid, instance, end.status, end.error));
        }
    } catch (error) {
        console.error(`[background_job] ${name} failed`, error);
        await data.leave(backgroundJob.uuid, instance, "failed", getErrorMessage(error, errorLength)).then(changed, () => {});
    } finally {
        clearInterval(beat);
        active.delete(backgroundJob.uuid);
        look();
    }
}

type BackgroundJobEnd = { 
    status: "done" | "failed" | "paused"; 
    error: string | null 
};

/**
 * runs the tasks that are left - null when the background job was taken away (cancelled, or by another instance)
 */
async function workTask(backgroundJob: BackgroundJobRaw, { definition }: BackgroundJobEntry, signal: AbortSignal): Promise<BackgroundJobEnd | null> {
    const context: BackgroundJobContext = { uuid: backgroundJob.uuid, input: backgroundJob.input, created_by: backgroundJob.created_by, signal };
    let latest = backgroundJob;
    let end: BackgroundJobEnd | null = null;
    let over = false;
    while (!over) {
        // every write of a task would rebuild the sessions - once for a batch of them is enough
        await runWithDeferredRebuild(async function () {
            const until = Date.now() + config.background_job.batch_ms;
            let worked = false;
            try {
                while (Date.now() < until) {
                    if (signal.aborted) {
                        over = true;
                        return;
                    }
                    const task = await data.nextTask(backgroundJob.uuid);
                    if (!task) {
                        over = true;
                        end = { status: "done", error: null };
                        return;
                    }
                    worked = true;
                    const result = await runTask(definition, task, context);
                    if (signal.aborted && "aborted" in result) {
                        await data.resetTask(backgroundJob.uuid);
                        over = true;
                        return;
                    }
                    if ("pause" in result) {
                        await data.resetTask(backgroundJob.uuid);
                        over = true;
                        end = { status: "paused", error: result.pause };
                        return;
                    }
                    const written = await data.endTask(backgroundJob.uuid, task.position, "error" in result ? { error: result.error } : { result: "result" in result ? result.result : null });
                    if (!written || written.instance !== instance) {
                        over = true;
                        return;
                    }
                    latest = written;
                    changed(written);
                }
            } finally {
                if (worked) {
                    await definition.flush?.(backgroundJob.input);
                }
            }
        });
    }
    // assigned within the callback, which the compiler does not follow
    const ended = end as BackgroundJobEnd | null;
    if (ended?.status !== "done") {
        return ended;
    }
    const { total, done, failed } = latest;
    await runWithDeferredRebuild(async () => { await definition.finish?.({ ...context, total, done, failed }); });
    return { status: failed > 0 && failed === total ? "failed" : "done", error: null };
}

type BackgroundTaskEnd = { result: unknown } | { error: string } | { pause: string } | { aborted: true };

/**
 * runs a task, again if the background job says so - and patiently when an ai is at its rate limit or away: a
 * background job is in no hurry
 */
async function runTask(definition: BackgroundJobEntry["definition"], task: data.BackgroundTask, context: BackgroundJobContext): Promise<BackgroundTaskEnd> {
    let waited = 0;
    for (let attempt = 1; ;) {
        try {
            return { result: await definition.run(task.data, context) };
        } catch (error) {
            if (context.signal.aborted) {
                return { aborted: true };
            }
            const reason = String((error as { reason?: unknown } | null)?.reason ?? "");
            const message = getErrorMessage(error, errorLength);
            if (reasonPause.test(reason)) {
                return { pause: message };
            }
            const wait = config.background_job.ai_retry.attempts[reason];
            if (wait) {
                if (++waited >= wait) {
                    return { pause: message };
                }
                await sleep(config.background_job.ai_retry.delay_ms, context.signal);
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
 * begins to work on the background jobs - on startup, once. what ran when hubsome was stopped goes on as soon as it booted
 */
export async function startRunner(): Promise<void> {
    if (timer) {
        return;
    }
    if (!config.app.cluster) {
        await data.expire().catch(error => console.error("[background_job] unable to take over the background jobs of the last run", error));
    }
    timer = runOutside(() => setInterval(look, config.background_job.poll_ms));
    look();
}

/**
 * stops to look for background jobs and aborts those that run, without a change of their state - for the tests, as a
 * restart would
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
