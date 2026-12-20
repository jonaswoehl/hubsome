import type { ThemeConfigValues, ThemeOption, ThemeOptionText, ThemeOptionView } from "@src/types/index.js";

import { themeOptionLengthMax } from "@src/scripts/theme/option.js";

/** 
 * a text of an option in the language of the backend - english, then the first one given, where it has no such language 
 */
function getThemeOptionText(text: ThemeOptionText | undefined, locale: string | null | undefined): string | null {
    if (text === undefined || typeof text === "string") {
        return text ?? null;
    }
    return text[locale ?? "en"] ?? text.en ?? Object.values(text)[0] ?? null;
}

/** 
 * the options as the form of the backend shows them, each with its value 
 */
export function getThemeOptionView(
    option: Record<string, ThemeOption>,
    value: ThemeConfigValues,
    locale: string | null | undefined
): ThemeOptionView[] {
    return Object.entries(option).map(([key, item]) => ({
        ...item,
        key,
        label: getThemeOptionText(item.label, locale) ?? key,
        description: getThemeOptionText(item.description, locale),
        value: value[key] ?? null,
        ...(item.type === "text" || item.type === "textarea" ? { max_length: item.max_length ?? themeOptionLengthMax } : {}),
        options: item.type === "select"
            ? item.options.map(entry => ({ value: entry.value, label: getThemeOptionText(entry.label, locale) ?? entry.value }))
            : null
    }));
}
