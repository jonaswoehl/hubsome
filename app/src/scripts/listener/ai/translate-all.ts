import type { Context } from "@src/types/index.js";

import { getSeoView } from "@src/scripts/view/ai.js";
import { getErrorMessage } from "@src/scripts/shared/status.js";

type ListenerOptions = {
    locale: string;
};

/**
 * translates every term without a translation into a language, as a background job (`translate` of
 * core/background_job/jobs.ts). unlike the other functions of the ai this one saves on its own: there are too many
 * terms to check each one first. only empty translations are written, never an existing one - and every one can be
 * changed afterwards under translations. only for the administration
 */
export default async function (target: unknown, options: ListenerOptions, utility: Context) {
    const { client, session, hook, locale, setTempValue } = utility;
    const { uuid: userUuid } = session.getIssuer();
    try {
        await hook["background_job/start"](null, "translate", { locale: options.locale }, { created_by: userUuid });
        setTempValue("ai_seo", await getSeoView(userUuid));
        await client.refresh("#ai-translate");
    } catch (error) {
        const reason = (error as { reason?: string } | null)?.reason;
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            reason === "background_job_empty"
                ? locale.translate("There is nothing left to translate.")
                : reason === "background_job_running"
                    ? locale.translate("A background job is still running.")
                    : locale.translate("AI: {error}", { error: getErrorMessage(error) })
        );
        throw error;
    }
}
