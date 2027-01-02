import type { AiInstance, BackgroundJob, ResourceUUID } from "@src/types/index.js";
import type { SeoTaskResult } from "@src/scripts/ai/feature/seo-audit.js";

import { getAssistantChat, getAssistantHistory, getAssistantInstance, getAssistantInstanceAll, getUserActor } from "@src/scripts/ai/assistant.js";
import { getUserBudget } from "@src/scripts/ai/service.js";
import { getSeoAudit, seoIssueLabel } from "@src/scripts/ai/feature/seo-audit.js";
import { getLanguages, getMissingTerms } from "@src/scripts/ai/feature/translate.js";
import { listBackgroundJob } from "@src/scripts/core/background_job/runner.js";
import database from "@src/scripts/database/index.js";
import { getResult, getTaskError } from "@src/scripts/database/background_job/data.js";
import { replaceEmoji } from "@src/scripts/ai/emoji.js";
import { getToolFor, isWriting } from "@src/scripts/ai/tool/catalog.js";
import { isBackendPageAllowed } from "@src/scripts/session/backend-access.js";
import { markdownToHtml } from "@src/scripts/shared/convert.js";
import { verify } from "@src/scripts/shared/uuid.js";
import * as config from "@src/config.js";

/**
 * an instance to choose for a conversation, with the share of their budget the user has used this month
 */
async function toInstanceOption(userUuid: ResourceUUID, instance: AiInstance, standard: boolean, selected: boolean) {
    const budget = getUserBudget(instance, userUuid);
    const used = budget ? await database.ai_instance.data.getUsageMonthly(instance.uuid, userUuid) : 0;
    return {
        // the standard is no choice of its own: it follows what an administrator sets
        value: standard ? null : instance.uuid,
        name: instance.name,
        model: instance.model,
        standard,
        selected,
        external: instance.data_policy === "external",
        restricted: instance.user_allowed !== null,
        budget: budget === null ? null : { percent: budget === 0 ? 100 : Math.min(100, Math.round(used / budget * 100)) }
    };
}

/**
 * what the page of the assistant shows: a conversation of the user, or a new one, and their history
 * @param chatUuid the conversation the address names - null for a new one
 */
export async function getAssistantView(userUuid: ResourceUUID, chatUuid: unknown) {
    const chat = verify(chatUuid) ? await getAssistantChat(userUuid, chatUuid) : null;
    const history = await getAssistantHistory(userUuid);
    const standard = getAssistantInstance(userUuid);
    const choice = getAssistantInstanceAll(userUuid).filter(item => item.uuid !== standard?.uuid);
    const chosen = choice.find(item => item.uuid === chat?.instance) ?? null;
    const instance = chosen ?? standard;
    return {
        chat: chat ? { 
            uuid: chat.uuid, 
            title: chat.title, 
            version: chat.version 
        } : null,
        // the address names a conversation that was deleted, or is not theirs
        missing: Boolean(chatUuid) && !chat,
        history: history.map(item => ({ ...item, open: item.uuid === chat?.uuid })),
        /** how long a conversation is kept - null for ever */
        retention_days: config.database.event.retention_days || null,
        // the answers of the model are markdown - shown as html, cleaned like every markdown of the backend
        entry: (chat?.entry ?? []).map(function (entry) {
            const cuttable = typeof entry.message === "number" && !chat?.busy;
            const item = { ...entry, can_edit: cuttable && entry.kind === "user", can_branch: cuttable && entry.kind === "assistant" };
            if (item.kind !== "assistant") {
                return item;
            }
            try {
                // without images: their address is fetched by the browser, which content read by a tool could use to
                // send data away
                return { ...item, html: replaceEmoji(markdownToHtml(item.text).replace(/<img\b[^>]*>/gi, "")) };
            } catch {
                return item;
            }
        }),
        pending: chat?.pending?.map(item => ({ text: item.text, change: item.change, delete: item.delete })) ?? null,
        busy: chat?.busy ?? false,
        instance: instance ? {
            name: instance.name,
            model: instance.model,
            external: instance.data_policy === "external",
            tools: instance.capability?.includes("tools") ?? false
        } : null,
        available: Boolean(standard) || choice.length > 0,
        /** the instances to choose from - null where there is no choice */
        choice: choice.length > 0 ? {
            required: !standard,
            option: await Promise.all([...(standard ? [standard] : []), ...choice]
                .map(item => toInstanceOption(userUuid, item, item === standard, item === instance)))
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

/**
 * the errors of a background job - its progress is shown in the header, and it is cancelled on the page of the
 * background jobs
 */
async function toErrorView(backgroundJob: BackgroundJob | null) {
    return backgroundJob ? {
        error: [...(backgroundJob.error ? [backgroundJob.error] : []), ...(backgroundJob.failed > 0 ? (await getTaskError(backgroundJob.uuid)).map(item => item.error) : [])],
        error_count: backgroundJob.failed
    } : null;
}

/**
 * what the seo page shows: every page and post with its issues, the suggestions of the last background job of the user
 * next to the item they belong to, what failed in it - and per language how many terms have no translation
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
        background_job: await toErrorView(backgroundJob),
        translation,
        background_job_translate: await toErrorView(backgroundJobTranslate)
    };
}
