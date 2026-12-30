import type { Context, ListenerTarget, ResourceUUID } from "@src/types/index.js";
import type { SeoTaskResult } from "@src/scripts/ai/feature/seo-audit.js";

import core from "@src/scripts/core/index.js";
import { getSeoAudit } from "@src/scripts/ai/feature/seo-audit.js";
import { clearResult, getResult, backgroundJobStatusOpen } from "@src/scripts/database/background_job/data.js";
import { getSeoBackgroundJob, getSeoView } from "@src/scripts/view/ai.js";
import { isBackendPageAllowed } from "@src/scripts/session/backend-access.js";
import { getErrorMessage } from "@src/scripts/shared/status.js";



type ListenerOptions = {
    action: "start" | "apply" | "discard";
    /** apply: one item only - every suggestion otherwise */
    resource?: "page" | "post";
    uuid?: ResourceUUID;
};

/** the items of one background job - enough for a session, and a limit to what a click may cost */
const itemLimit = 200;

/**
 * the seo page of the ai: `start` has the ai suggest the meta data of the ticked items (or of
 * every item with an issue) as a background job, `apply` writes the suggestions as they stand in the fields -
 * one or all of them - `discard` drops them. nothing is written before `apply`
 */
export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, session, hook, locale, setTempValue } = utility;
    const { uuid: userUuid } = session.getIssuer();
    const refresh = async function () {
        // the rows of the page come from its route - a refresh renders with what the route once gave
        setTempValue("ai_seo", await getSeoView(userUuid));
        await client.refresh();
    };
    const read = (name: string) => target.find(item => item.attributes.name === name)?.value;
    try {
        switch (options.action) {
            case "start": {
                const running = await getSeoBackgroundJob(userUuid);
                if (running && backgroundJobStatusOpen.includes(running.status)) {
                    throw locale.translate("A background job is still running.");
                }
                const allowed = getSeoAudit().filter(item => isBackendPageAllowed(userUuid, item.resource, "update"));
                const ticked = allowed.filter(item => read(`select:${item.resource}:${item.uuid}`) === true);
                const item = (ticked.length > 0 ? ticked : allowed.filter(entry => entry.issue.length > 0)).slice(0, itemLimit);
                if (item.length === 0) {
                    throw locale.translate("There is nothing to suggest - no item has an issue.");
                }
                await hook["background_job/start"](null, "seo-suggest", { task: item.map(({ resource, uuid }) => ({ resource, uuid })) }, { created_by: userUuid });
                await refresh();
                break;
            }
            case "apply": {
                const backgroundJob = await getSeoBackgroundJob(userUuid);
                const suggestion = (backgroundJob ? await getResult<SeoTaskResult>(backgroundJob.uuid) : []).filter(({ result: item }) =>
                    (!options.uuid || (item.uuid === options.uuid && item.resource === options.resource)) &&
                    isBackendPageAllowed(userUuid, item.resource, "update")
                );
                if (!backgroundJob || suggestion.length === 0) {
                    throw locale.translate("There is no suggestion to apply.");
                }
                client.execute("toggleLoadingOverlay", true);
                let applied = 0;
                for (const { position, result: item } of suggestion) {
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
                    await clearResult(backgroundJob.uuid, [position]);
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
            case "discard": {
                const backgroundJob = await getSeoBackgroundJob(userUuid);
                if (backgroundJob) {
                    await clearResult(backgroundJob.uuid);
                }
                await refresh();
                break;
            }
            default:
                throw `unknown action ${options.action}`;
        }
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("AI: {error}", { error: getErrorMessage(error) })
        );
        throw error;
    }
}
