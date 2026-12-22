import type { Context, ResourceUUID } from "@src/types/index.js";

import { suggestTranslation } from "@src/scripts/ai/feature/translate.js";
import { getErrorMessage } from "@src/scripts/shared/status.js";



type ListenerOptions = {
    /** the record whose properties are translated - none for the terms of the interface */
    resource?: string | null;
    resource_uuid?: ResourceUUID | null;
    /**
     * how the fields of the page are named: `edit` on locale/edit (`<uuid>:<locale>`), `tab` in the translation tab
     * of a record (`locale:<locale>:<uuid>`)
     */
    field?: "edit" | "tab";
};

/**
 * puts suggestions of the ai into the empty translation fields of the page - every term without a translation in a
 * language is translated from the first language, the content of the editor card by card. nothing is saved, the
 * person checks the suggestions and saves them
 */
export default async function (target: unknown, options: ListenerOptions, utility: Context) {
    const { client, locale } = utility;
    client.execute("toggleLoadingOverlay", true);
    try {
        const { suggestion, skipped } = await suggestTranslation(
            options.resource || null,
            options.resource_uuid || null
        );
        const selector = suggestion.map(item => (options.field === "tab"
            ? `textarea[name="locale:${item.locale}:${item.uuid}"]`
            : `textarea[name="${item.uuid}:${item.locale}"]`));
        suggestion.forEach((item, index) => client.setValue(selector[index] as string, item.value));
        if (selector.length > 0) {
            // setValue fires no event - the page learns of the changed fields like of typed ones
            client.execute("dispatchInput", selector.join(", "));
        }
        client.execute("toggleLoadingOverlay", false);
        const message = suggestion.length > 0
            ? locale.translate("{count} translations of the AI are in the fields - check them and save.", { count: suggestion.length })
            : locale.translate("There is nothing left to translate.");
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            skipped > 0
                ? `${message} ${locale.translate("{count} contents that are no plain text were left out.", { count: skipped })}`
                : message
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
