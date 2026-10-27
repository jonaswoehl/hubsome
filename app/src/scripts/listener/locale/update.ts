import type { Context, ListenerTarget, LocaleUpdateData } from "@src/types/index.js";

import shared from "@src/scripts/shared/index.js";

type ListenerOptions = {
    locale: string;
}

export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, hook, locale } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { locale: localeTarget } = options;
        const updateArray: LocaleUpdateData[] = [];
        for (const item of target) {
            if (!item.attributes.name || !shared.uuid.verify(item.attributes.name)) {
                continue;
            }
            const localeData = {
                uuid: item.attributes.name,
                value: item.value as string,
                locale: localeTarget
            };
            updateArray.push(localeData);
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
