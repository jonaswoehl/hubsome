import type { HelperOptions, Locale } from "@types";

import core from "@src/scripts/core/index.js";
import { getDefault, getSupported } from "@src/scripts/locale/request.js";
import database from "@src/scripts/database/index.js";

const cacheLocale = new Map();

export default function (
    term: string,
    locale: string,
    options: HelperOptions
): string {
    try {
        if (!cacheLocale.has(term)) {
            // make sure that the term is not currently added to the cache, which would result in a duplicate
            if (!registerQueue.has(term)) {
                registerQueue.add(term);
                register(term, locale, options.hash.default ?? null);
            }
            return options.hash.default ?? "";
        }
        const localeSet = cacheLocale.get(term);
        if (!localeSet[locale]) {
            throw "no locale found";
        }
        return localeSet[locale];
    } catch (error) {
        return "";
    }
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
    for (const item of localeDatabase) {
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

const registerQueue = new Set();

/**
 * registers a term in the default app locale to the database
 */
export async function register(
    key: string,
    locale?: string,
    defaultValue?: string
): Promise<void> {
    const localeDefault = getDefault();
    const uuidCreated = await database.locale.data.create({
        locale: localeDefault,
        term: key
    });
    if (defaultValue && locale) {
        await database.locale.data.update({
            uuid: uuidCreated,
            locale,
            value: defaultValue
        });
    }
    await core.cache.core.initializeResource("locale");
    await core.cache.session.rebuild();
    await initialize();
    registerQueue.delete(key);
}
