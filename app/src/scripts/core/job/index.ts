import { registerCoreJobAll } from "@src/scripts/core/job/jobs.js";
import { startNotify } from "@src/scripts/core/job/notify.js";
import { startRunner } from "@src/scripts/core/job/runner.js";

/**
 * registers the jobs of hubsome and begins to work on those that wait - on startup, once
 */
export async function start(): Promise<void> {
    registerCoreJobAll();
    startNotify();
    await startRunner();
}
