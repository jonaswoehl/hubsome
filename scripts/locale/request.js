import * as database from "../database/index.js";
import * as core from "../core/index.js";

/**
 * 
 * @returns an array containing all languages set by the user as available for the app in the backend
 */
async function getSupported() {
    try {
        const cacheCoreSetting = core.cache.core.get("setting");
        const languageAvailable = cacheCoreSetting ? cacheCoreSetting.core.language.available : await database.setting.core.language.getAvailable() ;
        const localeSupported = [...new Set(languageAvailable.map(function(item) {
            return item.language
        }))];
        return localeSupported
    } catch(error) {
        throw error
    }
}

async function getDefault() {
    try {
        const localeSupported = await getSupported();
        return localeSupported[0]
    } catch(error) {
        throw error
    }
}

/**
 * 
 * @returns all languages generally supported by the cms
 */
async function getValid() {
    try {
        const countryAll = core.cache.core.get("country") ?? await database.country.all.get();
        const localeValid = [...new Set(countryAll.map(function(item) {
            return item.language
        }))]
        return localeValid
    } catch(error) {
        throw error
    }
}

/**
 * 
 * @param {String} locale string representation of the locale to be checked for validity (e.g. "de")
 * @returns a boolean
 */
async function isLocaleValid(locale) {
    const localeValid = await getValid();
    return localeValid.some(function(localeValidItem) {
        return localeValidItem == locale
    });
}

/**
 * 
 * @param {String} locale string representation of the locale to be checked for the support by the app (set by the user via the backend)
 * @returns a boolean
 */
async function isLocaleSupported(locale) {
    const localeSupported = await getSupported();
    const valid = localeSupported.some(function(localeSupportedItem) {
        return localeSupportedItem == locale
    })
    return valid
}

/**
 * 
 * @param {Object} req the req object of the express route request
 * @param {Object} res the res object of the express route request
 * @returns 
 */
async function getCurrent(req, res) {
    try {
        if (req.session.locale && await isLocaleSupported(req.session.locale)) {
            return req.session.locale
        }
        // get the requested path with possibly containing locale, collection and slug
        const params = req.params?.["0"] ?? "";
        // define the supported locales
        const localeSupported = await getSupported();
        const localeSessionMember = res.locals.session.signin?.frontend ? res.locals.session.issuer.frontend.business.country.locale : null;
        const localeFallback = localeSessionMember && await isLocaleSupported(localeSessionMember) ? localeSessionMember : localeSupported[0];
        const requestLocale = params !== "" ? params.split("/")[0] : null;
        // check if a locale is in the requested url and if it matches one of the supported ones
        if (typeof res !== "undefined" && requestLocale == null) {
            return res.redirect(`/${localeFallback}`)
        }
        // check if the provided locale is valid (country in the database)
        const requestLocaleIsValid = await isLocaleValid(requestLocale);
        // check if the provided locale is valid and if so if it is supported for localization (setting - core - language)
        const requestLocaleIsSupported = requestLocaleIsValid ? localeSupported.some(function(localeSupportedItem) {
            return localeSupportedItem == requestLocale
        }) : false;
        // evaluate which locale to use from here on
        const localeAssigned = requestLocaleIsSupported ? requestLocale : localeFallback;
        // construct the regex to distinguish the locale from the collection and slug part of the url
        const regex = new RegExp(`^${localeAssigned}${/\//g.test(params) ? "\/" : ""}`, "g");
        // if the requested locale was not valid, redirect to the assigned locale
        if (typeof res !== "undefined" && requestLocaleIsSupported == false) {
            if (regex.test(params) == false) {
                const redirectUrl = `/${localeAssigned}/${requestLocaleIsValid ? params.replace(new RegExp("^" + requestLocale + "/"), "") : params}`
                // const redirectUrl = `/${localeAssigned}/${params.replace(new RegExp("^" + requestLocale + "/"), "")}`
                return res.redirect(redirectUrl)
            }
        }
        return localeAssigned
    } catch(error) {
        throw error
    }
}

export {getSupported, getValid, getCurrent, getDefault, isLocaleSupported}