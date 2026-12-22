import type { Context, Locale, ResourceUUID, Setting } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import { suggestSeo } from "@src/scripts/ai/feature/seo.js";
import { getErrorMessage } from "@src/scripts/shared/status.js";



type ListenerOptions = {
    resource: "page" | "post";
    uuid: ResourceUUID;
};

/**
 * puts a suggestion of the ai for the meta title and the meta description into the fields of a page or a post: for
 * the first language into the fields of the seo tab, for every further language into the fields of the translation
 * tab - each written from the content in that language. nothing is saved, the person checks the suggestions and
 * saves them like any other change
 */
export default async function (target: unknown, options: ListenerOptions, utility: Context) {
    const { client, locale } = utility;
    client.execute("toggleLoadingOverlay", true);
    try {
        if (options.resource !== "page" && options.resource !== "post") {
            throw `no seo suggestions for ${options.resource}`;
        }
        const language = core.cache.core.get<Setting>("setting")?.core.language.available ?? [];
        const suggestion = await suggestSeo(options.resource, options.uuid);
        const selector = ['input[name="meta_title"]', 'textarea[name="meta_description"]'];
        client.setValue('input[name="meta_title"]', suggestion.meta_title);
        client.setValue('textarea[name="meta_description"]', suggestion.meta_description);
        // the terms of the translation tab the meta data of the further languages is written to
        const term = (core.cache.core.get<Locale>("locale") ?? []).filter(item =>
            item.resource === options.resource && item.resource_uuid === options.uuid
        );
        const termTitle = term.find(item => item.resource_property === "meta_title");
        const termDescription = term.find(item => item.resource_property === "meta_description");
        let translated = 0;
        for (const item of language.slice(1)) {
            if (!termTitle && !termDescription) {
                break;
            }
            const suggestionLocale = await suggestSeo(options.resource, options.uuid, { locale: item.locale });
            for (const [entry, value] of [[termTitle, suggestionLocale.meta_title], [termDescription, suggestionLocale.meta_description]] as const) {
                if (entry) {
                    const field = `textarea[name="locale:${item.locale}:${entry.uuid}"]`;
                    client.setValue(field, value);
                    selector.push(field);
                }
            }
            translated++;
        }
        // the seo preview and its counters follow the fields while typing - setValue fires no event of its own
        client.execute("dispatchInput", selector.join(", "));
        client.execute("toggleLoadingOverlay", false);
        const message = [locale.translate("The suggestion of the AI is in the fields - check it and save.")];
        if (translated > 0) {
            message.push(locale.translate("The suggestions for {count} further languages are in the translation tab.", { count: translated }));
        } else if (language.length > 1) {
            message.push(locale.translate("Save once to get suggestions for the other languages as well."));
        }
        if (suggestion.hint.length > 0) {
            message.push(locale.translate("Hints: {hint}", { hint: suggestion.hint.join(" · ") }));
        }
        client.execute("displayStatusOverlay", "#overlay-status-success", message.join(" "));
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("The AI could not make a suggestion: {error}", { error: getErrorMessage(error) })
        );
        throw error;
    }
}
