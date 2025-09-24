import type {
    Country,
    Setting,
    HTTPRequest,
    HTTPResponse,
    AcceptLanguageHeaderDefinition
} from "@types";

import core from "@src/scripts/core/index.js";

/**
 * gets an array containing all languages set by the user as available for the app in the backend
 */
export function getSupported(): string[] {
    const setting = core.cache.core.get<Setting>("setting");
    if (setting?.core.language.available) {
        const localeSupported = [
            ...new Set(
                (setting.core.language.available as unknown as Country[]).map(
                    function (item) {
                        return item.locale;
                    }
                )
            )
        ];
        return localeSupported;
    }
    return ["de"];
}

/**
 * gets the default locale set for the apps resources and routing
 */
export function getDefault(): string {
    const localeSupported = getSupported();
    if (!localeSupported[0]) {
        throw "can not determine default locale";
    }
    return localeSupported[0];
}

/**
 * gets all locales generally supported by the instance
 */
export function getValid(): string[] {
    const country = core.cache.core.get<Country>("country");
    if (!country) {
        throw "no countries found";
    }
    const localeValid = [
        ...new Set(
            country.map(function (item) {
                return item.locale;
            })
        )
    ];
    return localeValid;
}

/**
 * checks wether the supplied locale is valid or not
 */
function isLocaleValid(
    /** string representation of the locale to be checked for validity (e.g. "de") */
    locale: string
): boolean {
    const localeValid = getValid();
    return localeValid.some(function (localeValidItem) {
        return localeValidItem == locale;
    });
}

/**
 * checks wether a locale is supported within the app
 */
export function isLocaleSupported(
    /** string representation of the locale to be checked for the support by the app (set by the user via the backend) */
    locale: string
): boolean {
    const localeSupported = getSupported();
    const valid = localeSupported.some(function (localeSupportedItem) {
        return localeSupportedItem == locale;
    });
    return valid;
}

/**
 * either redirects to the proper locale route or returns the requested locale
 */
export function getCurrent(req: HTTPRequest, res: HTTPResponse): string | void {
    try {
        // get the requested path with possibly containing locale, collection and slug
        const params = req.params?.["0"] ?? "";
        // const route = req.originalUrl.replace(/\/$/gm, "");
        const route = req.params["0"]?.replace(/\/$/gm, "") ?? "";
        const paramsComponents = route.split("/").filter(function (
            item: string
        ) {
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
            req.headers["accept-language"]
        );
        // define the supported locales
        const localeSupported = getSupported();
        const localeFallback =
            localePreferredByBrowser &&
            localePreferredByBrowser[0] !== undefined &&
            isLocaleValid(localePreferredByBrowser[0].locale)
                ? localePreferredByBrowser[0].locale
                : localeSupported[0];
        if (!localeFallback) {
            throw "can not find fallback locale";
        }
        // check if a locale is in the requested url and if it matches one of the supported ones
        if (!requestLocale) {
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
 * gets the accept language header definition (if present) sorted by quality
 */
function getAcceptLanguageHeader(
    acceptLanguageHeader?: string,
    preferred?: boolean
): AcceptLanguageHeaderDefinition[] | null {
    if (typeof acceptLanguageHeader !== "string" || !acceptLanguageHeader) {
        return null;
    }
    const acceptLanguageHeaderItems = [];
    const regexSplit = /(?<=[0-9]),/g;
    for (const item of acceptLanguageHeader.split(regexSplit)) {
        const [localeDefinition, qualityDefinition] = item.split(";");
        if (!localeDefinition) {
            throw `can not determine locale definition from ${localeDefinition}`;
        }
        if (!qualityDefinition) {
            throw `can not determine quality definition from ${qualityDefinition}`;
        }
        const localeComponents = localeDefinition.split(",");
        let language = null;
        let locale = null;
        if (localeComponents.length === 2) {
            language = localeComponents.at(0);
            locale = localeComponents.at(1);
        } else {
            if (localeComponents.at(0)?.includes("-")) {
                language = localeComponents.at(0);
                locale = localeComponents.at(0)?.split("-").at(0);
            } else {
                locale = localeComponents.at(0);
            }
        }

        if (!language || !locale) {
            // console.log("error detecting language and/or locale")
            continue;
        }

        const acceptLanguageDefinition: AcceptLanguageHeaderDefinition = {
            language,
            locale,
            quality: parseFloat(qualityDefinition.replace("q=", ""))
        };
        acceptLanguageHeaderItems.push(acceptLanguageDefinition);
    }
    return acceptLanguageHeaderItems.sort(function (a, b) {
        return b.quality - a.quality;
    });
}

function getRedirectUrl(urlComponents: string[], req: HTTPRequest): string {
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
