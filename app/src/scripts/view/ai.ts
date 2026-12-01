import type { ResourceUUID } from "@src/types/index.js";
import type { SeoJobResult } from "@src/scripts/ai/feature/seo-audit.js";

import { getAssistantConversation, getAssistantInstance, getUserActor } from "@src/scripts/ai/assistant.js";
import { getSeoAudit, seoIssueLabel } from "@src/scripts/ai/feature/seo-audit.js";
import { getLanguages, getMissingTerms } from "@src/scripts/ai/feature/translate.js";
import { getJob, jobKindSeo, jobKindTranslate } from "@src/scripts/ai/job.js";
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
 * what the seo page shows: every page and post with its issues, the suggestions of the last job of the user next to
 * the item they belong to, how far that job is - and per language how many terms have no translation yet
 */
export function getSeoView(userUuid: ResourceUUID) {
    const job = getJob<SeoJobResult>(jobKindSeo, userUuid);
    const suggestion = new Map((job?.result ?? []).map(item => [`${item.resource}:${item.uuid}`, item]));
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
    const jobTranslate = getJob(jobKindTranslate, userUuid);
    const toJobView = (item: ReturnType<typeof getJob>) => item ? {
        status: item.status,
        active: ["queued", "running"].includes(item.status),
        total: item.total,
        done: item.done,
        error: item.error.slice(0, 5),
        error_count: item.error.length
    } : null;
    return {
        row,
        row_issue: row.filter(item => item.issue.length > 0).length,
        suggestion_count: suggestion.size,
        job: toJobView(job),
        translation,
        job_translate: toJobView(jobTranslate)
    };
}
