import type { HelperOptions, HelperScope, ThemeOptionView } from "@types";

import { getActiveThemeOption, getThemeConfig } from "@src/scripts/theme/option-context.js";
import { getThemeOptionView } from "@src/scripts/view/theme_option.js";

export const scope: HelperScope = "backend";

/**
 * the options of the active theme with their saved values, for the form of the backend - read while rendering, so it
 * holds after a refresh of a listener too. a template of a theme reads `theme.config.<key>` instead
 *
 * usage: {{#each (themeOption)}}…{{/each}}
 */
export default function (options: HelperOptions): ThemeOptionView[] {
    return getThemeOptionView(
        getActiveThemeOption().option,
        getThemeConfig(),
        options.data?.root?.connection?.request?.locale_backend
    );
}
