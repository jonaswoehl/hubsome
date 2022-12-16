import * as database from "../database/index.js";
import * as core from "../core/index.js";

/**
 * 
 * @returns an array containing all languages set by the user as available for the app in the backend
 */
function getSupported() {
    return new Promise(async function(resolve, reject) {
        try {
            const cacheCoreSetting = core.cache.core.get("setting");
            const languageAvailable = cacheCoreSetting !== undefined ? cacheCoreSetting.core.language : await database.setting.core.language.getAvailable() ;
            const localeSupported = [...new Set(languageAvailable.map(function(item) {
              return item.language
            }))];
            resolve(localeSupported)
        } catch(error) {
            reject(error)
        }
    })
}

function getDefault() {
    return new Promise(async function(resolve, reject) {
        try {
            const localeSupported = await getSupported();
            resolve(localeSupported[0])
        } catch(error) {
            reject(error)
        }
    })
}

/**
 * 
 * @returns all languages generally supported by the cms
 */
function getValid() {
    return new Promise(async function(resolve, reject) {
        try {
            const cacheCoreCountry = core.cache.core.get("country");
            const countryAll = cacheCoreCountry !== undefined ? cacheCoreCountry : await database.country.all.get();
            const localeValid = [...new Set(countryAll.map(function(item) {
                return item.language
            }))]
            resolve(localeValid)
        } catch(error) {
            reject(error)
        }
    })
}

/**
 * 
 * @param {String} locale string representation of the locale to be checked for validity (e.g. "de")
 * @returns a boolean
 */
function isLocaleValid(locale) {
    return new Promise(async function(resolve, reject) {
        const localeValid = await getValid();
        const valid = localeValid.some(function(localeValidItem) {
            return localeValidItem == locale
        });
        resolve(valid)
    })
}

/**
 * 
 * @param {String} locale string representation of the locale to be checked for the support by the app (set by the user via the backend)
 * @returns a boolean
 */
function isLocaleSupported(locale) {
    return new Promise(async function(resolve, reject) {
        const localeSupported = await getSupported();
        const valid = localeSupported.some(function(localeSupportedItem) {
            return localeSupportedItem == locale
        })
        resolve(valid)
    })
}

/**
 * 
 * @param {Object} req the req object of the express route request
 * @param {Object} res the res object of the express route request
 * @returns 
 */
function getCurrent(req, res) {
    return new Promise(async function(resolve, reject) {
        try {
            // get the requested path with possibly containing locale, collection and slug
            const params = "params" in req && "0" in req.params ? req.params["0"] : "";
            // define the supported locales
            const localeSupported = await getSupported();
            let localeSessionMember = null;
            if ("signin" in req.session && "frontend" in req.session.signin) {
                const resource = ["member", "advisor"];
                let resourceActive = null;
                resource.forEach(function(item) {
                    if (item in req.session) {
                        resourceActive = item
                    }
                })
                const cacheCoreResource = core.cache.core.get(resourceActive);
                const indexResource = cacheCoreResource.findIndex(function(resourceItem) {
                    return resourceItem.uuid === req.session[resourceActive].uuid
                });
                const resourceData = cacheCoreResource !== null && indexResource !== -1 ? cacheCoreResource[indexResource] : null;
                if (resourceData !== null && resourceData.business_uuid !== null) {
                    const cacheCoreBusiness = core.cache.core.get("business");
                    const indexBusiness = cacheCoreBusiness.findIndex(function(businessItem) {
                        return businessItem.uuid === resourceData.business_uuid
                    })
                    const businessData = cacheCoreBusiness !== null && indexBusiness !== -1 ? cacheCoreBusiness[indexBusiness] : null;
                    businessData.country !== null ? localeSessionMember = businessData.country.language : localeSessionMember = null;
                }
            }
            const localeFallback = localeSessionMember !== null && await isLocaleSupported(localeSessionMember) ? localeSessionMember : localeSupported[0];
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
                    resolve(res.redirect(redirectUrl))
                }
            }
            resolve(localeAssigned)
        } catch(error) {
            reject(error)
        }
    })
}

export {getSupported, getValid, getCurrent, getDefault}