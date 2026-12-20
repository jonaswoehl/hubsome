import type { Context, ListenerTarget, ThemeConfigValue } from "@src/types/index.js";

import { clearThemePreview } from "@src/scripts/theme/option-context.js";

/** 
 * the values of the fields of the form by the key of their option 
 */
export function getOptionValue(target: ListenerTarget[]): Record<string, ThemeConfigValue> {
    return Object.fromEntries(
        target
            .filter(item => item.attributes.name)
            // an emptied text is an empty text, not the default of the option - which null stands for
            .map(item => [
                item.attributes.name as string,
                (item.value ?? (item.type === "number" ? null : "")) as ThemeConfigValue
            ])
    );
}

/**
 *  
 */
export default async function (target: ListenerTarget[], options: Record<string, never>, utility: Context) {
    const { client, hook, locale, session } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        await hook["setting/theme/update-config"](getOptionValue(target));
        clearThemePreview(session.id);
        await client.refresh();
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("The options of the theme were updated.")
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while updating the theme settings: {error}", { error })
        );
        throw error;
    }
}
