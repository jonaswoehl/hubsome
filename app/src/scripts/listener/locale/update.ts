import type { Context, ListenerTarget, LocaleUpdateData, Setting } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import shared from "@src/scripts/shared/index.js";

/**
 * saves the translations of locale/edit - a field per term and language, named <uuid>:<locale>. the language becomes the
 * column of the update, so only the available languages but the first (the source) are taken
 */
export default async function (target: ListenerTarget[], options: unknown, utility: Context) {
    const { client, hook, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const localeAvailable = (core.cache.core.get<Setting>("setting")?.core.language.available ?? [])
            .slice(1)
            .map(item => item.locale);
        const updateArray: LocaleUpdateData[] = [];
        for (const item of target) {
            const [uuid, localeTarget] = item.attributes.name?.split(":") ?? [];
            if (!uuid || !localeTarget || !shared.uuid.verify(uuid) || !localeAvailable.includes(localeTarget)) {
                continue;
            }
            updateArray.push({
                uuid,
                // an empty field arrives as null - it removes the translation
                value: typeof item.value === "string" ? item.value : null,
                locale: localeTarget
            });
        }
        await hook["locale/update"](updateArray);
        await client.refresh();
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Translations updated successfully.")
        );
        client.execute("toggleLoadingOverlay", false);
    } catch (error) {
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while updating the translations: {error}", { error })
        );
        client.execute("toggleLoadingOverlay", false);
        throw error;
    }
}
