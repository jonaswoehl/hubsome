import type { BackgroundJob, ResourceUUID } from "@src/types/index.js";
import type { SeoTaskResult } from "@src/scripts/ai/feature/seo-audit.js";

import { getAssistantConversation, getAssistantInstance, getUserActor } from "@src/scripts/ai/assistant.js";
import { getSeoAudit, seoIssueLabel } from "@src/scripts/ai/feature/seo-audit.js";
import { getLanguages, getMissingTerms } from "@src/scripts/ai/feature/translate.js";
import { listBackgroundJob } from "@src/scripts/core/background_job/runner.js";
import { isBackgroundJobAllAllowed } from "@src/scripts/view/background_job.js";
import { getResult, getTaskError, backgroundJobStatusOpen } from "@src/scripts/database/background_job/data.js";
import { getToolFor, isWriting } from "@src/scripts/ai/tool/catalog.js";
import { isBackendPageAllowed } from "@src/scripts/session/backend-access.js";
import { markdownToHtml } from "@src/scripts/shared/convert.js";

/** what the page of the assistant shows */
export function getAssistantView(userUuid: ResourceUUID) {
    const conversation = getAssistantConversation(userUuid);
    const instance = getAssistantInstance();
    return {
        // the answers of the model are markdown - shown as html, cleaned like every markdown of the backend
        entry: conversation.entry.map(function (item) {
            if (item.kind !== "assistant") {
                return item;
            }
            try {
                // without images: their address is fetched by the browser, which content read by a tool could use to
                // send data away
                return { ...item, html: markdownToHtml(item.text).replace(/<img\b[^>]*>/gi, "") };
            } catch {
                return item;
            }
        }),
        pending: conversation.pending?.map(item => ({ text: item.text, delete: item.delete })) ?? null,
        busy: conversation.busy,
        instance: instance ? {
            name: instance.name,
            model: instance.model,
            external: instance.data_policy === "external",
            tools: instance.capability.includes("tools")
        } : null,
        tool: getToolFor(getUserActor(userUuid)).map(item => ({ name: item.name, description: item.description, writing: isWriting(item) }))
    };
}

/**
 * the last background job of the suggestions of a user
 */
export async function getSeoBackgroundJob(userUuid: ResourceUUID): Promise<BackgroundJob | null> {
    return (await listBackgroundJob({ extension: null, code: "seo-suggest", created_by: userUuid, limit: 1 })).at(0) ?? null;
}

async function toProgressView(backgroundJob: BackgroundJob | null, userUuid: ResourceUUID) {
    return backgroundJob ? {
        uuid: backgroundJob.uuid,
        active: backgroundJobStatusOpen.includes(backgroundJob.status),
        can_cancel: backgroundJobStatusOpen.includes(backgroundJob.status) && (backgroundJob.created_by === userUuid || isBackgroundJobAllAllowed(userUuid)),
        total: backgroundJob.total,
        done: backgroundJob.done,
        error: [...(backgroundJob.error ? [backgroundJob.error] : []), ...(backgroundJob.failed > 0 ? (await getTaskError(backgroundJob.uuid)).map(item => item.error) : [])],
        error_count: backgroundJob.failed
    } : null;
}

/**
 * what the seo page shows: every page and post with its issues, the suggestions of the last background job of the user
 * next to the item they belong to, how far that background job is - and per language how many terms have no translation
 * yet
 */
export async function getSeoView(userUuid: ResourceUUID) {
    const backgroundJob = await getSeoBackgroundJob(userUuid);
    const suggestion = new Map((backgroundJob ? await getResult<SeoTaskResult>(backgroundJob.uuid) : []).map(({ result }) => [`${result.resource}:${result.uuid}`, result]));
    const row = getSeoAudit().filter(item => isBackendPageAllowed(userUuid, item.resource)).map(item => ({
        ...item,
        issue_label: item.issue.map(code => seoIssueLabel[code]),
        suggestion: suggestion.get(`${item.resource}:${item.uuid}`) ?? null
    }));
    let translation: { locale: string; language: string; missing: number }[] = [];
    try {
        const { source, target } = getLanguages();
        translation = target.map(item => ({
            locale: item.locale,
            language: item.language,
            missing: getMissingTerms(source, item).length
        }));
    } catch {
        // a single language - nothing to translate
    }
    // of any user - a language is translated by one background job at a time
    const backgroundJobTranslate = (await listBackgroundJob({ extension: null, code: "translate", limit: 1 })).at(0) ?? null;
    return {
        row,
        row_issue: row.filter(item => item.issue.length > 0).length,
        suggestion_count: suggestion.size,
        background_job: await toProgressView(backgroundJob, userUuid),
        translation,
        background_job_translate: await toProgressView(backgroundJobTranslate, userUuid)
    };
}
