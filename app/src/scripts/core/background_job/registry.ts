import type { CoreBackgroundJob, ExtensionBackgroundJob } from "@types";

import { StatusError } from "@src/scripts/shared/status.js";

/**
 * the background jobs that can run: those of hubsome (core/background_job/jobs.ts, registered once on
 * startup) and those of the extensions (registered in `init` with `utility.backgroundJob.register`, cleared on every
 * boot). what they are started with and how far they are is kept in the database, see core/background_job/runner.ts
 */

export type BackgroundJobEntry = { 
    extension: string | null; 
    definition: CoreBackgroundJob 
};

const registered = new Map<string, BackgroundJobEntry>();

/** the lane of the background jobs that ask an ai - of hubsome and of the extensions */
export const laneAi = "ai";

/**
 * the key of a background job, as `claim` of the database builds it - the code of an extension holds no slash
 */
export function getBackgroundJobKey(extension: string | null, code: string): string {
    return `${extension ?? ""}/${code}`;
}

/**
 * adds a background job of hubsome - on startup, once
 */
export function registerCoreBackgroundJob<Input = null, Task = null>(definition: CoreBackgroundJob<Input, Task>): void {
    registered.set(getBackgroundJobKey(null, definition.code), { extension: null, definition });
}

/**
 * adds a background job of an extension - one with the same code replaces it
 */
export function registerExtensionBackgroundJob<Input, Task>(extension: string, definition: ExtensionBackgroundJob<Input, Task>): void {
    const { code, label, lane, attempts } = definition ?? {};
    if (typeof code !== "string" || !/^[a-z][a-z0-9-]{0,62}$/.test(code)) {
        throw `the code of a background job is a name of lowercase letters, digits and -, not ${code}`;
    }
    if (typeof label !== "string" || !label.trim()) {
        throw `the background job ${code} needs a label`;
    }
    if (typeof definition.run !== "function") {
        throw `the background job ${code} needs a function run`;
    }
    if (attempts !== undefined && (!Number.isInteger(attempts) || attempts < 1)) {
        throw `the attempts of the background job ${code} are a whole number from 1`;
    }
    registered.set(getBackgroundJobKey(extension, code), {
        extension,
        definition: {
            ...definition,
            // a name of its own never meets a lane of hubsome or of another extension
            lane: lane === laneAi ? laneAi : `${extension}/${lane ?? ""}`
        }
    });
}

/**
 * removes the background jobs of the extensions - those of hubsome stay
 */
export function clearExtensionBackgroundJob(): void {
    for (const [key, entry] of registered) {
        if (entry.extension !== null) {
            registered.delete(key);
        }
    }
}

/**
 * removes every background job, those of hubsome as well - for the tests
 */
export function clearBackgroundJob(): void {
    registered.clear();
}

export function findBackgroundJobEntry(extension: string | null, code: string): BackgroundJobEntry | null {
    return registered.get(getBackgroundJobKey(extension, code)) ?? null;
}

/**
 * the background job - throws when there is none
 */
export function getBackgroundJobEntry(extension: string | null, code: string): BackgroundJobEntry {
    const entry = findBackgroundJobEntry(extension, code);
    if (!entry) {
        throw new StatusError(404, "not_found", extension === null ? `hubsome has no background job ${code}` : `the extension ${extension} has no background job ${code}`);
    }
    return entry;
}

export function getBackgroundJobKeyAll(): string[] {
    return [...registered.keys()];
}

/**
 * the background jobs that can be started by hand, without an input
 */
export function getBackgroundJobManual(): BackgroundJobEntry[] {
    return [...registered.values()].filter(entry => entry.definition.manual);
}
