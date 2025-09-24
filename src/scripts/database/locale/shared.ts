import type { LocaleRaw, Locale } from "@src/types/index.js";

export function extend(localeItem: LocaleRaw): Locale {
    localeItem._resource = "locale";
    return localeItem as Locale;
}
