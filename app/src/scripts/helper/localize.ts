import type { HelperScope } from "@types";
import type { HelperOptions, Locale, LocaleInitializeData } from "@types";

import core from "@src/scripts/core/index.js";
import { getDefault, getSupported } from "@src/scripts/locale/request.js";
import { getDataFromHash } from "@src/scripts/helper/shared.js";
import { translate as translateBackend } from "@src/scripts/locale/backend.js";
import { themePreviewQueryName } from "@src/scripts/theme/option-context.js";

const cacheLocale = new Map();

export const scope: HelperScope = "shared";

/**
 * translates a term of the default locale into the locale of the request.
 * usage:
 * {{localize "Rezept speichern"}} - the locale of the current request
 * {{localize "Rezept speichern" "en"}} - an explicit locale
 * {{localize "Rezept speichern" locale-en="Save recipe"}} - with its translations, one `locale-<code>` per locale. 
 * the template is the source of these translations: they are used right away, and
 * whenever one differs from the dictionary (or the term is not in it yet) it is written there - a
 * translation changed in the template reaches the database on the next render
 * {{localize "Rezept speichern" default="Save recipe"}} - a translation for the requested locale only
 * {{localize "{count} Rezepte" locale-en="{count} recipes" value-count=total}} - values for the
 * `{name}` style placeholders of the term and its translations, one `value-<name>` per placeholder.
 * they are filled in after the translation, so the dictionary keeps the placeholders - a placeholder
 * without a value stays as it is
 *
 * a term that has no translation for the locale yet is answered with the term itself, so a page never
 * shows a gap where a text belongs. a term that is not in the dictionary at all is registered there,
 * in the column of the default locale, so it can be translated in the backend
 */
export default function (
    term: string,
    locale: string | HelperOptions,
    options: HelperOptions
): string {
    if (arguments.length === 2) {
        options = locale as HelperOptions;
        locale = "";
    }
    if (options?.data?.engine?.identifier === "backend") {
        return translateBackend(
            term,
            (typeof locale === "string" && locale) || options?.data?.root?.connection?.request?.locale_backend,
            getDataFromHash(options?.hash ?? {}, "value"),
            getDataFromHash(options?.hash ?? {}, "locale")
        );
    }
    const localeTarget = (typeof locale === "string" && locale)
        || options?.data?.root?.connection?.request?.locale
        || getDefault();
    const translation: Record<string, string> = {
        ...(getDataFromHash(options?.hash ?? {}, "locale") ?? {})
    };
    // the older form: a translation for the locale the term is rendered in
    if (options?.hash?.default && !translation[localeTarget]) {
        translation[localeTarget] = options.hash.default;
    }
    // a page of the preview of the theme shows texts nobody saved - they do not get into the dictionary
    const preview = options?.data?.root?.connection?.request?.query?.[themePreviewQueryName] !== undefined;
    return translateFrontend(term, localeTarget, getDataFromHash(options?.hash ?? {}, "value"), translation, !preview);
}

/**
 * a term of the website in a language, with its `{name}` placeholders filled in - what the helper
 * renders, for texts that are not rendered by a template (e.g. the messages of an extension, see
 * `locale.translate` of the shared context). the translations handed over are written to the
 * dictionary like the ones of the helper
 */
export function translateFrontend(
    term: string,
    locale?: string | null,
    value?: Record<string, unknown> | null,
    translationInline?: Record<string, string> | null,
    /** false: neither the term nor its translations are written to the dictionary */
    write: boolean = true
): string {
    try {
        const localeDefault = getDefault();
        const localeTarget = locale || localeDefault;
        const translation: Record<string, string> = { ...(translationInline ?? {}) };
        // the term is the text of the default locale, so a translation for it does not go into the dictionary - it is
        // shown though: a template written in English that brings its German texts reads German on a German instance
        const textDefault = translation[localeDefault];
        delete translation[localeDefault];
        if (write) {
            synchronize(term, translation);
        }
        const text = localeTarget === localeDefault
            ? textDefault || term
            : translation[localeTarget] || cacheLocale.get(term)?.[localeTarget] || term;
        return fill(text, value ?? null);
    } catch (error) {
        return term;
    }
}

/**
 * a term of the website in a language like `translateFrontend` - but for texts hubsome brings itself (e.g. the cookie
 * banner): the translations handed over only fill the gaps of the dictionary, a translation changed in the backend is
 * kept instead of being written back on the next render
 */
export function translateFrontendDefault(
    term: string,
    locale?: string | null,
    translationDefault?: Record<string, string> | null
): string {
    const cached: Record<string, string> | undefined = cacheLocale.get(term);
    const missing: Record<string, string> = {};
    for (const [localeItem, value] of Object.entries(translationDefault ?? {})) {
        // the entry of the default locale is the term itself (the dictionary finds a term by it), so the text handed
        // over for it is always the one shown - see translateFrontend
        if (localeItem === getDefault() || !cached?.[localeItem]) {
            missing[localeItem] = value;
        }
    }
    return translateFrontend(term, locale, null, missing);
}

/**
 * sets the values into the `{name}` style placeholders of a text
 */
function fill(text: string, value: Record<string, unknown> | null): string {
    if (!value) {
        return text;
    }
    return text.replace(/\{(\w+)\}/g, (match, key: string) => {
        return key in value && value[key] !== undefined && value[key] !== null ? String(value[key]) : match;
    });
}

/**
 * builds the locale cache from the database
 */
export async function initialize(): Promise<Map<
    string,
    Record<string, string>
> | void> {
    const localeDatabase: Locale[] = core.cache.core.get("locale");
    if (!localeDatabase) {
        return;
    }
    const localeDefault = getDefault();
    const localeSupported = getSupported();
    // a term can be in the dictionary more than once - as a term of the user interface and as one of a
    // record (a page titled like a button). the rows bound to no record are the ones of this helper,
    // so they come last and win
    const rows = [...localeDatabase].sort((a, b) => Number(!a.resource) - Number(!b.resource));
    for (const item of rows) {
        const cacheItem: Record<string, string> = {};
        for (const locale of localeSupported) {
            if (!item[locale]) {
                const cachedAlready = cacheLocale.get(cacheItem[localeDefault]);
                if (cachedAlready?.[locale]) {
                    // need to directly write to the temp cacheItem and continue the for loop here, otherwise the original item in the core cache will be modified
                    cacheItem[locale] = cachedAlready[locale];
                    continue;
                }
            }
            cacheItem[locale] = item[locale];
        }
        cacheLocale.set(cacheItem[localeDefault], cacheItem);
    }
    return cacheLocale;
}

/** terms and translations waiting to be written, by term - see `synchronize` */
const pending = new Map<string, Record<string, string>>();
let flushTimer: ReturnType<typeof setTimeout> | null = null;

/**
 * compares the translations a template hands over with the dictionary and queues what is missing or
 * differs. the cache of this helper is updated at once, so the same difference is queued only once,
 * not on every render until it is written
 */
function synchronize(term: string, translation: Record<string, string>): void {
    if (!term) {
        return;
    }
    const localeDefault = getDefault();
    const localeSupported = getSupported();
    const cached: Record<string, string> | undefined = cacheLocale.get(term);
    const changed: Record<string, string> = {};
    for (const [locale, value] of Object.entries(translation)) {
        if (locale === localeDefault || !localeSupported.includes(locale) || typeof value !== "string" || !value) {
            continue;
        }
        if (cached?.[locale] !== value) {
            changed[locale] = value;
        }
    }
    if (cached && Object.keys(changed).length === 0) {
        return;
    }
    cacheLocale.set(term, { ...(cached ?? { [localeDefault]: term }), ...changed });
    pending.set(term, { ...(pending.get(term) ?? {}), ...changed });
    if (!flushTimer) {
        // collected for a moment, so every term of one render is written in a single call
        flushTimer = setTimeout(flush, 250);
    }
}

/**
 * writes the queued terms through hook `locale/initialize`, which creates missing rows, writes only
 * translations that differ and rebuilds the caches once
 */
async function flush(): Promise<void> {
    flushTimer = null;
    if (pending.size === 0) {
        return;
    }
    const entries: LocaleInitializeData[] = [...pending.entries()].map(([term, translation]) => ({
        term,
        translation
    }));
    pending.clear();
    try {
        // imported here, the hooks import the helpers through the engine
        const { default: hook } = await import("@src/scripts/hook/index.js");
        await hook["locale/initialize"](entries);
    } catch (error) {
        console.log(error);
    }
}

/**
 * registers a term in the default app locale to the database, with a translation for another locale
 */
export async function register(
    key: string,
    locale?: string,
    defaultValue?: string
): Promise<void> {
    synchronize(key, defaultValue && locale ? { [locale]: defaultValue } : {});
    await flush();
}
