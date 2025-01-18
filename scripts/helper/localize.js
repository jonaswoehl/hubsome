import * as cache from "../core/cache/index.js";
const core = {
    cache
}
import { promises as fs } from "fs";
import { getDefault, getSupported } from "../locale/request.js";
import path from "path";

const cacheLocale = new Map();

/**
 * 
 * @param {string} term 
 * @param {string} locale 
 * @param {import("@hubsome/types").HelperOptions} options 
 * @returns 
 */
export default function (term, locale, options) {
    try {
        if (!cacheLocale.has(term)) {
            const localeSetDefault = {};
            if (options.hash.default) {
                localeSetDefault[locale] = options.hash.default
            }
            register(term, options.hash.default ? localeSetDefault : null)
            return options.hash.default ?? ""
        }
        const localeSet = cacheLocale.get(term);
        if (!localeSet[locale]) {
            throw "no locale found"
        }
        return localeSet[locale]
    } catch(error) {
        return ""
    }
}

async function initialize() {
    /** @type {import("@hubsome/types").Locale[]} */
    const localeDatabase = core.cache.core.get("locale");
    if (!localeDatabase) {
        return
    }
    const localeDefault = getDefault();
    const localeSupported = getSupported();
    for (const item of localeDatabase) {
        const cacheItem = {};
        for (const locale of localeSupported) {
            if (!item[locale]) {
                const cachedAlready = cacheLocale.get(cacheItem[localeDefault])
                if (cachedAlready?.[locale]) {
                    // need to directly write to the temp cacheItem and continue the for loop here, otherwise the original item in the core cache will be modified
                    cacheItem[locale] = cachedAlready[locale]
                    continue
                }
            }
            cacheItem[locale] = item[locale]
        }
        cacheLocale.set(cacheItem[localeDefault], cacheItem)
    }
    try {
        const pathLocaleCustom = getLocalePath();
        await fs.access(pathLocaleCustom);

        const content = JSON.parse(await fs.readFile(pathLocaleCustom, {
            encoding: "utf-8"
        }));
        for (const key in content) {
            cacheLocale.set(key, content[key])
        }
    } catch(error) {}

    return cacheLocale
}

/**
 * 
 * @returns absolute path of locale file for currently active theme
 */
function getLocalePath() {
    const themeActive = core.cache.theme.get("data");
    const pathLocaleCustom = path.join(themeActive.file.path_absolute, "locale.json");
    return pathLocaleCustom
}

const registerQueue = new Map();
async function runRegister() {
    for (const [ key, localeSet ] of registerQueue.entries()) {
        await register(key, localeSet, true);
        registerQueue.delete(key)
    }
}
/**
 * 
 * @param {string} key 
 * @param {object} localeSet 
 * @returns 
 */
async function register(key, localeSet, internalCall) {
    if (!internalCall) {
        registerQueue.set(key, localeSet);
        runRegister();
        return
    }
    const pathLocaleCustom = getLocalePath();
    try {
        await fs.access(pathLocaleCustom)
    } catch(error) {
        await fs.writeFile(pathLocaleCustom, "{}", {
            encoding: "utf-8"
        })
    }
    const content = JSON.parse(await fs.readFile(pathLocaleCustom, {
        encoding: "utf-8"
    }));
    const localeSetSanitized = {};
    const localeSupported = await getSupported();
    for (const locale of localeSupported) {
        localeSetSanitized[locale] = key
    }
    for (const locale in localeSet) {
        if (!localeSetSanitized[locale]) {
            continue
        }
        localeSetSanitized[locale] = localeSet[locale]
    }
    content[key] = localeSetSanitized;
    await fs.writeFile(pathLocaleCustom, JSON.stringify(content, null, 4), {
        encoding: "utf-8"
    })
    await initialize();
    return localeSetSanitized
}

export { 
    initialize,
    register
}