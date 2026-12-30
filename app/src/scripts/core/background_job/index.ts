import { registerCoreBackgroundJobAll } from "@src/scripts/core/background_job/jobs.js";
import { startNotify } from "@src/scripts/core/background_job/notify.js";
import { startRunner } from "@src/scripts/core/background_job/runner.js";

/**
 * registers the background jobs of hubsome and begins to work on those that wait - on startup, once
 */
export async function start(): Promise<void> {
    registerCoreBackgroundJobAll();
    startNotify();
    await startRunner();
}
