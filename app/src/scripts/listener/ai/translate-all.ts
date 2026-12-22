import type { Context, Locale } from "@src/types/index.js";

import { getLanguages, getMissingTerms, translateTerms } from "@src/scripts/ai/feature/translate.js";
import { cancelJob, clearJob, createJob, getJob, jobKindTranslate, waitForJob } from "@src/scripts/ai/job.js";
import { getSeoView } from "@src/scripts/view/ai.js";
import { getErrorMessage } from "@src/scripts/shared/status.js";



type ListenerOptions = {
    action: "start" | "cancel";
    locale?: string;
};

/** the terms translated and saved in one step of the job */
const chunkSize = 20;

/**
 * translates every term without a translation into a language, as a job in the background.
 * unlike the other functions of the ai this one saves on its own: there are too many terms to check each one first.
 * only empty translations are written, never an existing one - and every one can be changed afterwards under
 * translations. only for the administration
 */
export default async function (target: unknown, options: ListenerOptions, utility: Context) {
    const { client, session, hook, locale, setTempValue } = utility;
    const { uuid: userUuid } = session.getIssuer();
    const refresh = async function () {
        setTempValue("ai_seo", getSeoView(userUuid));
        await client.refresh();
    };
    try {
        if (options.action === "cancel") {
            cancelJob(jobKindTranslate, userUuid);
            await refresh();
            return;
        }
        const running = getJob(jobKindTranslate, userUuid);
        if (running && ["queued", "running"].includes(running.status)) {
            throw locale.translate("A job is still running.");
        }
        const { source, target: languageAll } = getLanguages();
        const language = languageAll.find(item => item.locale === options.locale);
        if (!language) {
            throw `the language ${options.locale} is not available`;
        }
        const missing = getMissingTerms(source, language);
        if (missing.length === 0) {
            throw locale.translate("There is nothing left to translate.");
        }
        const chunk: (Locale & Record<string, unknown>)[][] = [];
        for (let index = 0; index < missing.length; index += chunkSize) {
            chunk.push(missing.slice(index, index + chunkSize));
        }
        clearJob(jobKindTranslate, userUuid);
        const job = createJob<typeof chunk[number], number>(jobKindTranslate, userUuid, chunk, async function (term) {
            const { suggestion } = await translateTerms(term, source, language, { created_by: userUuid });
            if (suggestion.length > 0) {
                await hook["locale/update"](suggestion.map(item => ({ uuid: item.uuid, locale: item.locale, value: item.value })));
            }
            return suggestion.length;
        });
        client.execute("toggleProgressOverlay", true);
        await waitForJob(job, (done, total) => client.execute("updateProgress", Math.round(done / Math.max(1, total) * 100)));
        client.execute("toggleProgressOverlay", false);
        await refresh();
        const count = job.result.reduce((sum, item) => sum + item, 0);
        client.execute(
            "displayStatusOverlay",
            job.error.length > 0 ? "#overlay-status-error" : "#overlay-status-success",
            job.error.length > 0
                ? locale.translate("{count} translations saved, {failed} steps failed: {error}", { count, failed: job.error.length, error: job.error.at(0) ?? "" })
                : locale.translate("{count} translations into {language} saved.", { count, language: language.language })
        );
    } catch (error) {
        client.execute("toggleProgressOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("AI: {error}", { error: getErrorMessage(error) })
        );
        throw error;
    }
}
