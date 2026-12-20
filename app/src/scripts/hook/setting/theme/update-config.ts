import type { ThemeConfigValue, ThemeConfigValues } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import { getThemeConfigStored } from "@src/scripts/theme/option.js";
import { getActiveThemeOption, getThemeConfig } from "@src/scripts/theme/option-context.js";

/**
 * the values of the options of the active theme - those given replace those stored, the others are kept, null sets one
 * back to its default. the website shows them with the next page, see `theme/option-context`
 */
export default async function (data: Record<string, ThemeConfigValue>): Promise<ThemeConfigValues> {
    const { name, option } = getActiveThemeOption();
    const { value } = await database.setting.theme.config.get();
    await database.setting.theme.config.update({
        value: { 
            ...value, 
            [name]: getThemeConfigStored(option, value[name], data) 
        }
    });
    await core.cache.core.initializeResource("setting");
    await core.cache.session.rebuild();
    return getThemeConfig();
}
