import * as core from "../core/index.js";

/**
 * gets an array containing all languages set by the user as available for the app in the backend
 * @returns {string[]}
 */
function getSupported() {
    try {
        const cacheCoreSetting = core.cache.core.get("setting");
        if (cacheCoreSetting?.core.language.available) {
            const localeSupported = [
                ...new Set(
                    cacheCoreSetting.core.language.available.map(
                        function (item) {
                            return item.locale;
                        }
                    )
                )
            ];
            return localeSupported;
        }
        return ["de"];
    } catch (error) {
        throw error;
    }
}

/**
 * gets the default locale set for the apps resources and routing
 * @returns {string} the default locale
 */
function getDefault() {
    try {
        const localeSupported = getSupported();
        return localeSupported[0];
    } catch (error) {
        throw error;
    }
}

/**
 * gets all locales generally supported by the cms
 * @returns {string[]} an array of locales
 */
function getValid() {
    try {
        const localeValid = [
            ...new Set(
                core.cache.core.get("country").map(function (item) {
                    return item.locale;
                })
            )
        ];
        return localeValid;
    } catch (error) {
        throw error;
    }
}

/**
 * checks wether the supplied locale is valid or not
 * @param {string} locale string representation of the locale to be checked for validity (e.g. "de")
 * @returns {boolean} the locale validity
 */
function isLocaleValid(locale) {
    const localeValid = getValid();
    return localeValid.some(function (localeValidItem) {
        return localeValidItem == locale;
    });
}

/**
 * checks wether a locale is supported within the app
 * @param {string} locale string representation of the locale to be checked for the support by the app (set by the user via the backend)
 * @returns {boolean} if the locale is supported
 */
function isLocaleSupported(locale) {
    const localeSupported = getSupported();
    const valid = localeSupported.some(function (localeSupportedItem) {
        return localeSupportedItem == locale;
    });
    return valid;
}

/**
 *
 * @param {import("@hubsome/types").HTTPRequest} req the req object of the express route request
 * @param {import("express").Response} res the res object of the express route request
 * @returns {string | undefined} either redirects to the proper locale route or returns the requested locale
 */
function getCurrent(req, res) {
    try {
        // get the requested path with possibly containing locale, collection and slug
        const params = req.params?.["0"] ?? "";
        // const route = req.originalUrl.replace(/\/$/gm, "");
        const route = req.params["0"].replace(/\/$/gm, "");
        const paramsComponents = route.split("/").filter(function (item) {
            return item;
        });
        const requestLocale =
            paramsComponents.length > 0 ? paramsComponents.at(0) : null;
        if (req.session.locale && isLocaleSupported(req.session.locale)) {
            // app has locale preference, but user called different locale site
            /*
            if (requestLocale && req.session.locale !== requestLocale) {
                const newUrlComponents = [req.session.locale];
                if (paramsComponents.length > 1) {
                    newUrlComponents.push(...paramsComponents.slice(1))
                }
                return res.redirect(getRedirectUrl(newUrlComponents, req))
            }
            */
            return req.session.locale;
        }
        const localePreferredByBrowser = getAcceptLanguageHeader(
            req.headers["accept-language"],
            true
        );
        // define the supported locales
        const localeSupported = getSupported();
        const localeFallback =
            localePreferredByBrowser &&
            isLocaleValid(localePreferredByBrowser.locale)
                ? localePreferredByBrowser.locale
                : localeSupported.at(0);
        // check if a locale is in the requested url and if it matches one of the supported ones
        if (res && !requestLocale) {
            res.redirect(`/${localeFallback}`);
            return;
        }
        // check if the provided locale is valid (country in the database)
        const requestLocaleIsValid = isLocaleValid(requestLocale);
        // check if the provided locale is valid and if so if it is supported for localization (setting - core - language)
        const requestLocaleIsSupported = requestLocaleIsValid
            ? localeSupported.some(function (localeSupportedItem) {
                  return localeSupportedItem == requestLocale;
              })
            : false;
        // evaluate which locale to use from here on
        const localeAssigned = requestLocaleIsSupported
            ? requestLocale
            : localeFallback;
        // construct the regex to distinguish the locale from the collection and slug part of the url
        const regex = new RegExp(
            `^${localeAssigned}${/\//g.test(params) ? "\/" : ""}`,
            "g"
        );
        // if the requested locale was not valid, redirect to the assigned locale
        if (res && !requestLocaleIsSupported) {
            if (!regex.test(params)) {
                const redirectUrlComponents = [localeAssigned];
                if (
                    (requestLocaleIsValid && paramsComponents.length > 1) ||
                    (!requestLocaleIsValid && paramsComponents.length > 0)
                ) {
                    redirectUrlComponents.push(...paramsComponents);
                }
                return res.redirect(getRedirectUrl(redirectUrlComponents, req));
            }
        }
        return localeAssigned;
    } catch (error) {
        throw error;
    }
}

/**
 *
 * @param {string} acceptLanguageHeader
 * @param {boolean} [preferred]
 * @returns {import("@hubsome/types").AcceptLanguageHeaderDefinition | import("@hubsome/types").AcceptLanguageHeaderDefinition[]}
 */
function getAcceptLanguageHeader(acceptLanguageHeader, preferred) {
    if (typeof acceptLanguageHeader !== "string" || !acceptLanguageHeader) {
        return null;
    }
    const acceptLanguageHeaderItems = [];
    const regexSplit = /(?<=[0-9]),/g;
    for (const item of acceptLanguageHeader.split(regexSplit)) {
        const [localeDefinition, qualityDefinition] = item.split(";");
        const localeComponents = localeDefinition.split(",");
        let language = null;
        let locale = null;
        if (localeComponents.length === 2) {
            language = localeComponents.at(0);
            locale = localeComponents.at(1);
        } else {
            if (localeComponents.at(0).includes("-")) {
                language = localeComponents.at(0);
                locale = localeComponents.at(0).split("-").at(0);
            } else {
                locale = localeComponents.at(0);
            }
        }
        /** @type {import("@hubsome/types").AcceptLanguageHeaderDefinition} */
        const acceptLanguageDefinition = {
            language,
            locale,
            quality: parseFloat(qualityDefinition.replace("q=", ""))
        };
        acceptLanguageHeaderItems.push(acceptLanguageDefinition);
    }
    return preferred
        ? acceptLanguageHeaderItems
              .sort(function (a, b) {
                  return a.quality > b.quality;
              })
              .at(0)
        : acceptLanguageHeaderItems;
}

/**
 *
 * @param {string[]} urlComponents
 * @param {import("express").Request} req
 * @returns
 */
function getRedirectUrl(urlComponents, req) {
    let url = `/${urlComponents.join("/")}`;
    if (req.query) {
        url += "?";
        for (const key in req.query) {
            url += `${key}=${req.query[key]}&`;
        }
        url = url.replace(/(\&|\?)$/gm, "");
    }
    return url;
}

export { getSupported, getValid, getCurrent, getDefault, isLocaleSupported };
