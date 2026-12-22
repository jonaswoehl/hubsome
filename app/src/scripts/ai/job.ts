import type { ResourceUUID } from "@src/types/index.js";

import shared from "@src/scripts/shared/index.js";
import { getErrorMessage } from "@src/scripts/shared/status.js";

/**
 * the batch jobs of the ai (e.g. seo suggestions for many pages, the translation of every missing term): one job
 * at a time and one item after the other, so that a slow local model is not asked for everything at once and the
 * backend stays usable. a job goes on when the person leaves the page, its results wait for them.
 *
 * kept in memory: a restart of hubsome ends the jobs and drops their results - nothing of a job is written before
 * the person applies it, but for the jobs that say so (`kind` translate)
 */

/** the kinds of the jobs of hubsome: the seo suggestions and the translation of every missing term */
export const jobKindSeo = "seo";
export const jobKindTranslate = "translate";

export interface AiJob<R = unknown> {
    uuid: ResourceUUID;
    kind: string;
    /** the user who started it - only they see it */
    owner: ResourceUUID;
    status: "queued" | "running" | "done" | "cancelled";
    total: number;
    done: number;
    /** what went wrong with single items - the job goes on with the next one */
    error: string[];
    result: R[];
    created_at: Date;
}

interface JobInternal<I, R> {
    job: AiJob<R>;
    item: I[];
    work: (item: I) => Promise<R | null>;
    finished: Promise<void>;
    resolve: () => void;
}

const jobAll = new Map<ResourceUUID, JobInternal<any, any>>();
const queue: ResourceUUID[] = [];
let running = false;

/** jobs that ended are dropped after this time, with their results */
const retention = 6 * 60 * 60 * 1000;

function sweep(): void {
    const now = Date.now();
    for (const [uuid, entry] of jobAll) {
        if (["done", "cancelled"].includes(entry.job.status) && now - entry.job.created_at.getTime() > retention) {
            jobAll.delete(uuid);
        }
    }
}

/**
 * an item that runs into the rate limit of the instance or of its provider waits and is tried again - a job is in
 * no hurry, and ending it would lose the items left
 */
async function workPatiently<I, R>(work: (item: I) => Promise<R | null>, item: I): Promise<R | null> {
    for (let attempt = 0; ; attempt++) {
        try {
            return await work(item);
        } catch (error) {
            if ((error as { reason?: string })?.reason !== "ai_rate_limited" || attempt >= 5) {
                throw error;
            }
            await new Promise(resolve => setTimeout(resolve, 15_000));
        }
    }
}

async function runQueue(): Promise<void> {
    if (running) {
        return;
    }
    running = true;
    try {
        for (let uuid = queue.shift(); uuid; uuid = queue.shift()) {
            const entry = jobAll.get(uuid);
            if (!entry || entry.job.status !== "queued") {
                entry?.resolve();
                continue;
            }
            entry.job.status = "running";
            for (const item of entry.item) {
                // cancelled while it ran - `status` is changed from outside
                if ((entry.job.status as AiJob["status"]) === "cancelled") {
                    break;
                }
                try {
                    const result = await workPatiently(entry.work, item);
                    if (result !== null) {
                        entry.job.result.push(result);
                    }
                } catch (error) {
                    entry.job.error.push(getErrorMessage(error));
                    // a budget or a limit that is used up fails every further item as well
                    if (/ai_budget|ai_instance_missing/.test(String((error as { reason?: string })?.reason ?? ""))) {
                        entry.job.done = entry.job.total;
                        break;
                    }
                }
                entry.job.done++;
            }
            if ((entry.job.status as AiJob["status"]) !== "cancelled") {
                entry.job.status = "done";
            }
            entry.resolve();
        }
    } finally {
        running = false;
    }
}

/** queues a job - `work` is called for one item after the other, what it returns (unless null) is a result */
export function createJob<I, R>(
    kind: string,
    owner: ResourceUUID,
    item: I[],
    work: (item: I) => Promise<R | null>
): AiJob<R> {
    sweep();
    let resolve: () => void = () => undefined;
    const finished = new Promise<void>(done => { resolve = done; });
    const job: AiJob<R> = {
        uuid: shared.uuid.create(),
        kind,
        owner,
        status: "queued",
        total: item.length,
        done: 0,
        error: [],
        result: [],
        created_at: new Date()
    };
    jobAll.set(job.uuid, { job, item, work, finished, resolve });
    queue.push(job.uuid);
    void runQueue();
    return job;
}

export function getJob<R = unknown>(kind: string, owner: ResourceUUID): AiJob<R> | null {
    sweep();
    const found = [...jobAll.values()]
        .map(entry => entry.job)
        .filter(job => job.kind === kind && job.owner === owner)
        .sort((a, b) => b.created_at.getTime() - a.created_at.getTime());
    return (found.at(0) as AiJob<R> | undefined) ?? null;
}

/** resolves once the job ended, `onProgress` is told how far it is about once a second */
export async function waitForJob(job: AiJob, onProgress?: (done: number, total: number) => void): Promise<void> {
    const entry = jobAll.get(job.uuid);
    if (!entry) {
        return;
    }
    const timer = onProgress ? setInterval(() => onProgress(entry.job.done, entry.job.total), 1000) : null;
    try {
        await entry.finished;
    } finally {
        if (timer) {
            clearInterval(timer);
        }
    }
}

export function cancelJob(kind: string, owner: ResourceUUID): void {
    const job = getJob(kind, owner);
    if (job && ["queued", "running"].includes(job.status)) {
        job.status = "cancelled";
    }
}

/** drops the jobs of a kind of a user, with their results - e.g. once the results are applied */
export function clearJob(kind: string, owner: ResourceUUID): void {
    for (const [uuid, entry] of jobAll) {
        if (entry.job.kind === kind && entry.job.owner === owner && ["done", "cancelled"].includes(entry.job.status)) {
            jobAll.delete(uuid);
        }
    }
}
