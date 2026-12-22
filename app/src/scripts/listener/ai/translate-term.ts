import type { Context, Locale, ResourceUUID } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import { getLanguages, translateTerms, type TranslationSuggestion } from "@src/scripts/ai/feature/translate.js";
import { getErrorMessage } from "@src/scripts/shared/status.js";



type ListenerOptions = {
    /** the term that is translated */
    uuid?: ResourceUUID;
    /** the language it is translated into - none for every language but the source */
    locale?: string;
    /** the record the term belongs to - none for a term of the interface. checked against the term */
    resource?: string | null;
    /**
     * how the fields of the page are named: `edit` on locale/edit (`<uuid>:<locale>`), `tab` in the translation tab
     * of a record (`locale:<locale>:<uuid>`)
     */
    field?: "edit" | "tab";
};

/**
 * puts the suggestions of the ai for one term into its fields - in one language, or without `locale` in every language
 * but the source. the counterpart of ai/translate-locale for a single term, so a page with many terms is translated
 * step by step instead of in one long call. it translates whether a field is empty or not, as the person asks for this
 * term. nothing is saved, the person checks the suggestions and saves them
 */
export default async function (target: unknown, options: ListenerOptions, utility: Context) {
    const { client, locale } = utility;
    client.execute("toggleLoadingOverlay", true);
    try {
        const { source, target: languageAll } = getLanguages();
        const language = options.locale ? languageAll.filter(item => item.locale === options.locale) : languageAll;
        if (language.length === 0) {
            throw `the language ${options.locale} is not available`;
        }
        const term = ((core.cache.core.get<Locale>("locale") ?? []) as (Locale & Record<string, unknown>)[])
            .find(item => item.uuid === options.uuid);
        // the access to the listener is checked by the resource of its options - it has to be the one of the term
        if (!term || (term.resource ?? null) !== (options.resource || null)) {
            throw `the term ${options.uuid} was not found`;
        }
        const value = term[source.locale];
        if (typeof value !== "string" || !value.trim()) {
            throw locale.translate("The term has no text in the source language.");
        }
        const suggestion: TranslationSuggestion[] = [];
        for (const item of language) {
            suggestion.push(...(await translateTerms([term], source, item)).suggestion);
        }
        client.execute("toggleLoadingOverlay", false);
        if (suggestion.length === 0) {
            client.execute(
                "displayStatusOverlay",
                "#overlay-status-error",
                locale.translate("This content is no plain text and is left out.")
            );
            return;
        }
        const selector = suggestion.map(item => (options.field === "tab"
            ? `textarea[name="locale:${item.locale}:${item.uuid}"]`
            : `textarea[name="${item.uuid}:${item.locale}"]`));
        suggestion.forEach((item, index) => client.setValue(selector[index] as string, item.value));
        // setValue fires no event - the page learns of the changed fields like of typed ones
        client.execute("dispatchInput", selector.join(", "));
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            suggestion.length === 1
                ? locale.translate("The translation of the AI is in the field - check it and save.")
                : locale.translate("{count} translations of the AI are in the fields - check them and save.", { count: suggestion.length })
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("The AI could not translate: {error}", { error: getErrorMessage(error) })
        );
        throw error;
    }
}
