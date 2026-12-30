import type { BackgroundJob, ResourceUUID, SessionConnection, User } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import { getPageLocale, toBackgroundJobView } from "@src/scripts/core/background_job/notify.js";
import { getBackgroundJobManual, type BackgroundJobEntry } from "@src/scripts/core/background_job/registry.js";
import { listBackgroundJob } from "@src/scripts/core/background_job/runner.js";
import { getTaskError } from "@src/scripts/database/background_job/data.js";
import { isBackendComponentAllowed } from "@src/scripts/session/backend-access.js";

/** the component whose holders see and manage the background jobs of everybody */
const componentAll = ["setting_system"];

export const isBackgroundJobAllAllowed = (userUuid: ResourceUUID): boolean => isBackendComponentAllowed(userUuid, componentAll);

/**
 * whether a user may start a background job by hand - with the component it names, otherwise only who manages the system
 */
export function isBackgroundJobStartAllowed(userUuid: ResourceUUID, { definition }: BackgroundJobEntry): boolean {
    return isBackgroundJobAllAllowed(userUuid) || (!!definition.component && isBackendComponentAllowed(userUuid, [definition.component]));
}

/**
 * what the page of the background jobs shows: those of the user, or of everybody for who manages the system - and those
 * that can be started by hand
 */
export async function getBackgroundJobView(userUuid: ResourceUUID, connection: SessionConnection) {
    const all = isBackgroundJobAllAllowed(userUuid);
    const locale = getPageLocale(connection);
    const user = core.cache.core.get<User>("user") ?? [];
    const toRow = async function (backgroundJob: BackgroundJob) {
        const creator = user.find(item => item.uuid === backgroundJob.created_by);
        return {
            ...toBackgroundJobView(backgroundJob, locale),
            created_at: backgroundJob.created_at,
            finished_at: backgroundJob.finished_at,
            created_by: creator ? `${creator.first_name ?? ""} ${creator.last_name ?? ""}`.trim() || creator.email : null,
            registered: backgroundJob.registered,
            progress: Math.round(backgroundJob.done / Math.max(1, backgroundJob.total) * 100),
            task_error: backgroundJob.failed > 0 ? (await getTaskError(backgroundJob.uuid, 3)).map(item => item.error) : [],
            can_cancel: ["queued", "running", "paused"].includes(backgroundJob.status),
            can_resume: backgroundJob.status === "paused",
            can_retry: ["done", "failed"].includes(backgroundJob.status) && (backgroundJob.failed > 0 || backgroundJob.status === "failed")
        };
    };
    return {
        all,
        row: await Promise.all((await listBackgroundJob(all ? {} : { created_by: userUuid })).map(toRow)),
        manual: getBackgroundJobManual().filter(entry => isBackgroundJobStartAllowed(userUuid, entry)).map(({ extension, definition }) => ({
            extension,
            code: definition.code,
            label: definition.label
        }))
    };
}
