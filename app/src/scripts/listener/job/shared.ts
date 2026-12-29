import type { Context, JobRun, ResourceUUID } from "@src/types/index.js";

import { getJobRun } from "@src/scripts/core/job/runner.js";
import { getJobView, isJobAllAllowed } from "@src/scripts/view/job.js";
import { runWithStatus } from "../shared.js";

/**
 * renders the list of the jobs anew, with the jobs as they are now
 */
export async function refreshJobView({ client, session, getValue, setTempValue }: Context): Promise<void> {
    setTempValue("job_view", await getJobView(session.getIssuer().uuid, getValue("connection")));
    await client.refresh("#job-view");
}

/**
 * changes a job of the user - or of anybody, for who manages the system - and shows the page anew
 */
export async function changeJob(utility: Context, uuid: ResourceUUID, action: (uuid: ResourceUUID) => Promise<JobRun>): Promise<void> {
    await runWithStatus(utility, async function () {
        const userUuid = utility.session.getIssuer().uuid;
        const run = await getJobRun(uuid);
        if (!run || (run.created_by !== userUuid && !isJobAllAllowed(userUuid))) {
            throw utility.locale.translate("The job does not exist anymore.");
        }
        await action(uuid);
        await refreshJobView(utility);
        return null;
    }, "The job could not be changed: {error}", { refresh: false });
}
