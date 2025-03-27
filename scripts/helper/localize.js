import * as cache from "../core/cache/index.js";
const core = {
    cache
};
import { getDefault, getSupported } from "../locale/request.js";
import * as database from "../database/index.js";

const cacheLocale = new Map();

/**
 *
 * @param {string} term
 * @param {string} locale
 * @param {import("@hubsome/types").HelperOptions} options
 * @returns {string} the localized string
 */
export default function (term, locale, options) {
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
 * @returns {Promise<Map<string,Object<string,string>>>}
 */
async function initialize() {
    /** @type {import("@hubsome/types").Locale[]} */
    const localeDatabase = core.cache.core.get("locale");
    if (!localeDatabase) {
        return;
    }
    const localeDefault = getDefault();
    const localeSupported = getSupported();
    for (const item of localeDatabase) {
        const cacheItem = {};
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
 * @param {string} key
 * @param {string} [locale]
 * @param {string} [defaultValue]
 */
async function register(key, locale, defaultValue) {
    const localeDefault = getDefault();
    const uuidCreated = await database.locale.data.create(
        {},
        localeDefault,
        key
    );
    if (defaultValue) {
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

export { initialize, register };
