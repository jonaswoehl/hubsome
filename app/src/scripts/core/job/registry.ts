import type { CoreJob, ExtensionJob } from "@types";

import { StatusError } from "@src/scripts/shared/status.js";

/**
 * the jobs that can run in the background: those of hubsome (core/job/jobs.ts, registered once on startup) and those of the
 * extensions (registered in `init` with `utility.job.register`, cleared on every boot). what they are started with and how far
 * they are is kept in the database, see core/job/runner.ts
 */

export type JobEntry = { 
    extension: string | null; 
    definition: CoreJob 
};

const registered = new Map<string, JobEntry>();

/** the lane of the jobs that ask an ai - of hubsome and of the extensions */
export const laneAi = "ai";

/**
 * the key of a job, as `claim` of the database builds it - the code of an extension holds no slash
 */
export function getJobKey(extension: string | null, code: string): string {
    return `${extension ?? ""}/${code}`;
}

/**
 * adds a job of hubsome - on startup, once
 */
export function registerCoreJob<Input = null, Step = null>(definition: CoreJob<Input, Step>): void {
    registered.set(getJobKey(null, definition.code), { extension: null, definition });
}

/**
 * adds a job of an extension - one with the same code replaces it
 */
export function registerExtensionJob<Input, Step>(extension: string, definition: ExtensionJob<Input, Step>): void {
    const { code, label, lane, attempts } = definition ?? {};
    if (typeof code !== "string" || !/^[a-z][a-z0-9-]{0,62}$/.test(code)) {
        throw `the code of a job is a name of lowercase letters, digits and -, not ${code}`;
    }
    if (typeof label !== "string" || !label.trim()) {
        throw `the job ${code} needs a label`;
    }
    if (typeof definition.run !== "function") {
        throw `the job ${code} needs a function run`;
    }
    if (attempts !== undefined && (!Number.isInteger(attempts) || attempts < 1)) {
        throw `the attempts of the job ${code} are a whole number from 1`;
    }
    registered.set(getJobKey(extension, code), {
        extension,
        definition: {
            ...definition,
            // a name of its own never meets a lane of hubsome or of another extension
            lane: lane === laneAi ? laneAi : `${extension}/${lane ?? ""}`
        }
    });
}

/**
 * removes the jobs of the extensions - those of hubsome stay
 */
export function clearExtensionJob(): void {
    for (const [key, entry] of registered) {
        if (entry.extension !== null) {
            registered.delete(key);
        }
    }
}

/**
 * removes every job, those of hubsome as well - for the tests
 */
export function clearJob(): void {
    registered.clear();
}

export function findJob(extension: string | null, code: string): JobEntry | null {
    return registered.get(getJobKey(extension, code)) ?? null;
}

/**
 * the job - throws when there is none
 */
export function getJob(extension: string | null, code: string): JobEntry {
    const entry = findJob(extension, code);
    if (!entry) {
        throw new StatusError(404, "not_found", extension === null ? `hubsome has no job ${code}` : `the extension ${extension} has no job ${code}`);
    }
    return entry;
}

export function getJobKeyAll(): string[] {
    return [...registered.keys()];
}

/**
 * the jobs that can be started by hand, without an input
 */
export function getJobManual(): JobEntry[] {
    return [...registered.values()].filter(entry => entry.definition.manual);
}
