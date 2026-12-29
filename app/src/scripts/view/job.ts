import type { JobRun, ResourceUUID, SessionConnection, User } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import { getPageLocale, toJobRunView } from "@src/scripts/core/job/notify.js";
import { getJobManual, type JobEntry } from "@src/scripts/core/job/registry.js";
import { listJobRun } from "@src/scripts/core/job/runner.js";
import { getStepError } from "@src/scripts/database/job_run/data.js";
import { isBackendComponentAllowed } from "@src/scripts/session/backend-access.js";

/** the component whose holders see and manage the jobs of everybody */
const componentAll = ["setting_system"];

export const isJobAllAllowed = (userUuid: ResourceUUID): boolean => isBackendComponentAllowed(userUuid, componentAll);

/**
 * whether a user may start a job by hand - with the component it names, otherwise only who manages the system
 */
export function isJobStartAllowed(userUuid: ResourceUUID, { definition }: JobEntry): boolean {
    return isJobAllAllowed(userUuid) || (!!definition.component && isBackendComponentAllowed(userUuid, [definition.component]));
}

/**
 * what the page of the jobs shows: those of the user, or of everybody for who manages the system - and those that can be
 * started by hand
 */
export async function getJobView(userUuid: ResourceUUID, connection: SessionConnection) {
    const all = isJobAllAllowed(userUuid);
    const locale = getPageLocale(connection);
    const user = core.cache.core.get<User>("user") ?? [];
    const toRow = async function (run: JobRun) {
        const creator = user.find(item => item.uuid === run.created_by);
        return {
            ...toJobRunView(run, locale),
            created_at: run.created_at,
            finished_at: run.finished_at,
            created_by: creator ? `${creator.first_name ?? ""} ${creator.last_name ?? ""}`.trim() || creator.email : null,
            registered: run.registered,
            progress: Math.round(run.done / Math.max(1, run.total) * 100),
            step_error: run.failed > 0 ? (await getStepError(run.uuid, 3)).map(item => item.error) : [],
            can_cancel: ["queued", "running", "paused"].includes(run.status),
            can_resume: run.status === "paused",
            can_retry: ["done", "failed"].includes(run.status) && (run.failed > 0 || run.status === "failed")
        };
    };
    return {
        all,
        row: await Promise.all((await listJobRun(all ? {} : { created_by: userUuid })).map(toRow)),
        manual: getJobManual().filter(entry => isJobStartAllowed(userUuid, entry)).map(({ extension, definition }) => ({
            extension,
            code: definition.code,
            label: definition.label
        }))
    };
}
