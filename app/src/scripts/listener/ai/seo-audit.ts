import type { Context, ListenerTarget, ResourceUUID } from "@src/types/index.js";
import type { SeoJobResult } from "@src/scripts/ai/feature/seo-audit.js";

import core from "@src/scripts/core/index.js";
import { getSeoAudit } from "@src/scripts/ai/feature/seo-audit.js";
import { suggestSeo } from "@src/scripts/ai/feature/seo.js";
import { cancelJob, clearJob, createJob, getJob, jobKindSeo, waitForJob } from "@src/scripts/ai/job.js";
import { getSeoView } from "@src/scripts/view/ai.js";
import { isBackendPageAllowed } from "@src/scripts/session/backend-access.js";
import { getErrorMessage } from "@src/scripts/shared/status.js";



type ListenerOptions = {
    action: "start" | "apply" | "discard" | "cancel";
    /** apply: one item only - every suggestion otherwise */
    resource?: "page" | "post";
    uuid?: ResourceUUID;
};

/** the items of one job - enough for a session, and a limit to what a click may cost */
const itemLimit = 200;

/**
 * the seo page of the ai: `start` has the ai suggest the meta data of the ticked items (or of
 * every item with an issue) as a job in the background, `apply` writes the suggestions as they stand in the fields -
 * one or all of them - `discard` drops them, `cancel` ends a running job. nothing is written before `apply`
 */
export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, session, hook, locale, setTempValue } = utility;
    const { uuid: userUuid } = session.getIssuer();
    const refresh = async function () {
        // the rows of the page come from its route - a refresh renders with what the route once gave
        setTempValue("ai_seo", getSeoView(userUuid));
        await client.refresh();
    };
    const read = (name: string) => target.find(item => item.attributes.name === name)?.value;
    try {
        switch (options.action) {
            case "start": {
                const running = getJob(jobKindSeo, userUuid);
                if (running && ["queued", "running"].includes(running.status)) {
                    throw locale.translate("A job is still running.");
                }
                const allowed = getSeoAudit().filter(item => isBackendPageAllowed(userUuid, item.resource, "update"));
                const ticked = allowed.filter(item => read(`select:${item.resource}:${item.uuid}`) === true);
                const item = (ticked.length > 0 ? ticked : allowed.filter(entry => entry.issue.length > 0)).slice(0, itemLimit);
                if (item.length === 0) {
                    throw locale.translate("There is nothing to suggest - no item has an issue.");
                }
                clearJob(jobKindSeo, userUuid);
                const job = createJob<typeof item[number], SeoJobResult>(jobKindSeo, userUuid, item, async function (entry) {
                    const suggestion = await suggestSeo(entry.resource, entry.uuid, { created_by: userUuid });
                    return {
                        resource: entry.resource,
                        uuid: entry.uuid,
                        meta_title: suggestion.meta_title,
                        meta_description: suggestion.meta_description
                    };
                });
                client.execute("toggleProgressOverlay", true);
                await waitForJob(job, (done, total) => client.execute("updateProgress", Math.round(done / Math.max(1, total) * 100)));
                client.execute("toggleProgressOverlay", false);
                await refresh();
                client.execute(
                    "displayStatusOverlay",
                    job.error.length > 0 ? "#overlay-status-error" : "#overlay-status-success",
                    job.error.length > 0
                        ? locale.translate("{count} suggestions made, {failed} failed: {error}", { count: job.result.length, failed: job.error.length, error: job.error.at(0) ?? "" })
                        : locale.translate("{count} suggestions made - check them and apply.", { count: job.result.length })
                );
                break;
            }
            case "apply": {
                const job = getJob<SeoJobResult>(jobKindSeo, userUuid);
                const suggestion = (job?.result ?? []).filter(item =>
                    (!options.uuid || (item.uuid === options.uuid && item.resource === options.resource)) &&
                    isBackendPageAllowed(userUuid, item.resource, "update")
                );
                if (!job || suggestion.length === 0) {
                    throw locale.translate("There is no suggestion to apply.");
                }
                client.execute("toggleLoadingOverlay", true);
                let applied = 0;
                for (const item of suggestion) {
                    const metaTitle = read(`suggest:${item.resource}:${item.uuid}:meta_title`);
                    const metaDescription = read(`suggest:${item.resource}:${item.uuid}:meta_description`);
                    if (!core.cache.core.get<{ uuid: string }>(item.resource)?.some(entry => entry.uuid === item.uuid)) {
                        continue;
                    }
                    // an emptied field arrives as null and is saved empty - only a field the page does not have is undefined
                    const toValue = (value: unknown, suggested: string) =>
                        value === undefined ? suggested : (typeof value === "string" ? value.trim() : "");
                    await hook["shared/patch"](item.uuid, item.resource, {
                        meta_title: toValue(metaTitle, item.meta_title),
                        meta_description: toValue(metaDescription, item.meta_description)
                    }, { updated_by: userUuid });
                    job.result.splice(job.result.indexOf(item), 1);
                    applied++;
                }
                client.execute("toggleLoadingOverlay", false);
                await refresh();
                client.execute(
                    "displayStatusOverlay",
                    "#overlay-status-success",
                    locale.translate("Meta data of {count} items saved.", { count: applied })
                );
                break;
            }
            case "discard":
                clearJob(jobKindSeo, userUuid);
                await refresh();
                break;
            case "cancel":
                cancelJob(jobKindSeo, userUuid);
                await refresh();
                break;
            default:
                throw `unknown action ${options.action}`;
        }
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute("toggleProgressOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("AI: {error}", { error: getErrorMessage(error) })
        );
        throw error;
    }
}
