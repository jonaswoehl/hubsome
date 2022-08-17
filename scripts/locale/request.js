import * as database from "../database/index.js";

function getSupported() {
    return new Promise(async function(resolve, reject) {
        try {
            const countryActive = await database.setting.core.language.getAvailable();
            const localeSupported = [...new Set(countryActive.map(function(item) {
              return item.language
            }))];
            resolve(localeSupported)
        } catch(error) {
            reject(error)
        }
    })
}

function getValid() {
    return new Promise(async function(resolve, reject) {
        try {
            const countryAll = await database.country.all.get();
            const localeValid = [...new Set(countryAll.map(function(item) {
                return item.language
            }))]
            resolve(localeValid)
        } catch(error) {
            reject(error)
        }
    })
}

function isLocaleValid(locale) {
    return new Promise(async function(resolve, reject) {
        const localeValid = await getValid();
        const valid = localeValid.some(function(localeValidItem) {
            return localeValidItem == locale
        });
        resolve(valid)
    })
}

function isLocaleSupported(locale) {
    return new Promise(async function(resolve, reject) {
        const localeSupported = await getSupported();
        const valid = localeSupported.some(function(localeSupportedItem) {
            return localeSupportedItem == locale
        })
        resolve(valid)
    })
}

function getCurrent(req, res) {
    return new Promise(async function(resolve, reject) {
        try {
            // get the requested path with possibly containg locale, collection and slug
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
                const resourceData = await database[resourceActive].data.get(req.session[resourceActive].uuid);
                if (resourceData.business_uuid !== null) {
                    const businessData = await database.business.data.get(resourceData.business_uuid);
                    "country" in businessData ? localeSessionMember = businessData.country.language : localeSessionMember = null;
                }
            }
            const localeFallback = localeSessionMember !== null && await isLocaleSupported(localeSessionMember) ? localeSessionMember : localeSupported[0];
            const requestLocale = params !== "" ? params.split("/")[0] : null;
            // check if a locale is in the requested url and if it matches one of the supported ones
            if (typeof res !== "undefined" && requestLocale == null) {
                resolve(res.redirect(`/${localeFallback}`))
            }
            // check if the provided locale is valid (country in the database)
            const requestLocaleIsValid = await isLocaleValid(requestLocale);
            // check if the provided locale is valid and if so if it is supported for localization (setting - core - language)
            const requestLocaleIsSupported = requestLocaleIsValid ? localeSupported.some(function(localeSupportedItem) {
                return localeSupportedItem == requestLocale
            }) : false;
            // evaluate which locale to use from here on
            const localeAssigned = requestLocaleIsSupported ? requestLocale : localeFallback;
            // construct the regex to distinguish to locale from the collection and slug part of the url
            const regex = new RegExp(`^${localeAssigned}${/\//g.test(params) ? "\/" : ""}`, "g");
            // if the requested locale was not valid, redirect to the assigned locale
            if (typeof res !== "undefined" && requestLocaleIsSupported == false) {
                if (regex.test(params) == false) {
                    resolve(res.redirect(`/${localeAssigned}/${params.replace(new RegExp("^" + requestLocale + "/"), "")}`))
                }
            }
            resolve(localeAssigned)
        } catch(error) {
            reject(error)
        }
    })
}

export {getSupported, getValid, getCurrent}