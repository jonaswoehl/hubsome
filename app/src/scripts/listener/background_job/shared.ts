import type { Context, BackgroundJob, ResourceUUID } from "@src/types/index.js";

import { getBackgroundJob } from "@src/scripts/core/background_job/runner.js";
import { getBackgroundJobView, isBackgroundJobAllAllowed } from "@src/scripts/view/background_job.js";
import { runWithStatus } from "../shared.js";

/**
 * renders the list of the background jobs anew, with the background jobs as they are now
 */
export async function refreshBackgroundJobView({ client, session, getValue, setTempValue }: Context): Promise<void> {
    setTempValue("background_job_view", await getBackgroundJobView(session.getIssuer().uuid, getValue("connection")));
    await client.refresh("#background-job-view");
}

/**
 * changes a background job of the user - or of anybody, for who manages the system - and shows the page anew
 */
export async function changeBackgroundJob(utility: Context, uuid: ResourceUUID, action: (uuid: ResourceUUID) => Promise<BackgroundJob>): Promise<void> {
    await runWithStatus(utility, async function () {
        const userUuid = utility.session.getIssuer().uuid;
        const backgroundJob = await getBackgroundJob(uuid);
        if (!backgroundJob || (backgroundJob.created_by !== userUuid && !isBackgroundJobAllAllowed(userUuid))) {
            throw utility.locale.translate("The background job does not exist anymore.");
        }
        await action(uuid);
        await refreshBackgroundJobView(utility);
        return null;
    }, "The background job could not be changed: {error}", { refresh: false });
}
