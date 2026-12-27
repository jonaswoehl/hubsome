import type {
    Country,
    Setting,
    SettingCoreLanguageRaw,
    HTTPRequest,
    HTTPResponse
} from "@types";

import core from "@src/scripts/core/index.js";
import { getWildcardPath } from "@src/scripts/shared/path.js";
import { previewQueryName } from "@src/scripts/shared/preview.js";

import { getAcceptedLocale } from "./accept-language.js";

/**
 * the language of the website.
 *
 * the languages a website is offered in are set in the backend (`setting.core.language.available`),
 * the first of them is its default
 * 
 * the language of a request is set into its session (`session.locale`), so a theme or an
 * extension can tell it from the session context, and into `connection.request.locale`
 *
 * the preview of the content in the backend is in the default language, the one its draft is written in - whatever the
 * browser or the session prefers, and without a change of the language of the session
 */

/** the cookie a preferred language may be kept in - set by a theme or an extension */
export const localeCookieName = "locale";

/** the query that switches the language of a website without languages in its addresses */
export const localeQueryName = "locale";

export type LocaleMethod = SettingCoreLanguageRaw["method"];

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
        if (localeSupported.length > 0) {
            return localeSupported;
        }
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
 * checks wether the supplied locale is valid or not - known to the instance, offered or not
 */
function isLocaleValid(
    /** string representation of the locale to be checked for validity (e.g. "de") */
    locale: string
): boolean {
    try {
        return getValid().includes(locale);
    } catch (error) {
        return false;
    }
}

/**
 * the first of the candidates that the instance offers, else its default language - e.g. the language of an order for
 * its mails and its invoice
 */
export function getSupportedOrDefault(...candidate: (string | null | undefined)[]): string {
    return candidate.find((item): item is string => isLocaleSupported(item)) ?? getDefault();
}

/**
 * checks wether a locale is supported within the app
 */
export function isLocaleSupported(
    /** string representation of the locale to be checked for the support by the app (set by the user via the backend) */
    locale: string | null | undefined
): boolean {
    return typeof locale === "string" && getSupported().includes(locale);
}

/**
 * how the language of a request is told - see the top of this file. anything but `session` (e.g. no
 * setting cached yet) is `parameter`, so a request is always either redirected or given a language
 */
export function getMethod(): LocaleMethod {
    return core.cache.core.get<Setting>("setting")?.core.language.method === "session" ? "session" : "parameter";
}

/**
 * what goes in front of every address of the website in a language - nothing, if the addresses do
 * not carry the language. without a language the default one
 */
export function getUrlPrefix(locale: string | null | undefined): string {
    return getMethod() === "parameter" ? `/${locale || getDefault()}` : "";
}

/** a cookie of the request, read from its header */
function getCookie(req: HTTPRequest, name: string): string | null {
    for (const item of (req.headers.cookie ?? "").split(";")) {
        const [key, ...value] = item.trim().split("=");
        if (key === name) {
            try {
                return decodeURIComponent(value.join("="));
            } catch (error) {
                return value.join("=");
            }
        }
    }
    return null;
}

/**
 * whether a request is a page of the preview of the content in the backend (see `editor/preview`)
 */
function isContentPreview(req: HTTPRequest): boolean {
    return req.query?.[previewQueryName.content] !== undefined;
}

/**
 * the language a request prefers when its address does not tell: the one of its cookie, else the one
 * of its session, else the first offered one of its browser (`de-AT` matches `de`), else the default -
 * the default at once for the preview of the content
 */
export function getPreferred(req: HTTPRequest): string {
    if (isContentPreview(req)) {
        return getDefault();
    }
    const cookie = getCookie(req, localeCookieName);
    if (isLocaleSupported(cookie)) {
        return cookie as string;
    }
    if (isLocaleSupported(req.session?.locale)) {
        return req.session.locale as string;
    }
    return getAcceptedLocale(req.headers["accept-language"], isLocaleSupported) ?? getDefault();
}

/** the path of a request, split into its parts */
function getPathComponents(req: HTTPRequest): string[] {
    return getWildcardPath(req).split("/").filter(Boolean);
}

/**
 * either redirects to the proper address or returns the locale of the request - which is then set in
 * its session as well
 */
export function getCurrent(req: HTTPRequest, res: HTTPResponse): string | void {
    const pathComponents = getPathComponents(req);
    const first = pathComponents.at(0) ?? null;
    let locale: string;
    switch (getMethod()) {
        case "parameter": {
            if (first && isLocaleSupported(first)) {
                locale = first;
                break;
            }
            // a language that is not offered is replaced, anything else is a path without a language
            const path = first && isLocaleValid(first) ? pathComponents.slice(1) : pathComponents;
            res.redirect(getRedirectUrl([getPreferred(req), ...path], req));
            return;
        }
        case "session": {
            // an address with a language in front, e.g. of the time the addresses carried it, is the
            // address without it in that language
            if (first && isLocaleSupported(first)) {
                req.session.locale = first;
                res.redirect(getRedirectUrl(pathComponents.slice(1), req));
                return;
            }
            const requested = req.query?.[localeQueryName];
            if (typeof requested === "string" && isLocaleSupported(requested)) {
                locale = requested;
                break;
            }
            // the website stays in the language the user reads it in
            if (isContentPreview(req)) {
                return getPreferred(req);
            }
            locale = getPreferred(req);
            break;
        }
    }
    // set, so the session context tells the language the request asked for
    req.session.locale = locale;
    return locale;
}

/** an address of the website from its parts, with the query of the request */
function getRedirectUrl(urlComponents: string[], req: HTTPRequest): string {
    const url = `/${urlComponents.filter(Boolean).join("/")}`;
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(req.query ?? {})) {
        for (const item of Array.isArray(value) ? value : [value]) {
            if (typeof item === "string") {
                query.append(key, item);
            }
        }
    }
    const search = query.toString();
    return search ? `${url}?${search}` : url;
}
