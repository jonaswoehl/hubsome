import type { BackupRun, ResourceUUID } from "@src/types/index.js";

import { runBackup } from "@src/scripts/backup/run.js";
import { StatusError } from "@src/scripts/shared/status.js";

/**
 * makes a backup as the plan of the settings does (setting `core.backup`): on the instance and at every active target, then
 * deletes the oldest ones beyond what is kept. resolves when it is done, also when a target failed - `status` says so.
 * one at a time, also across the instances: while a backup is being made, one by hand (`created_by`) throws 409
 * `backup_running`, the one of the schedule (without `created_by`) is skipped and gives null
 */
export default async function (options: { created_by?: ResourceUUID | null } = {}): Promise<BackupRun | null> {
    const run = await runBackup(options.created_by ?? "core");
    if (!run && options.created_by) {
        throw new StatusError(409, "backup_running", "a backup is being made already");
    }
    return run;
}
