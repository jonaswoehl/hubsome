const functional = ["download", "signin", "signout"];
const frontend = ["index", "share"];
const statics = ["assets", "media"];
const routes = ["api", "@hubsome"];
import { siteMap } from "../../routes/frontend/site.js";

const invalidCharacter = /\s|,|_|\/|\.|[äÄöÖüÜß]/;
import { aliasMap } from "../../routes/frontend/site.js";
import * as core from "../core/index.js";

/**
 * checks if a given slug is free to use or already taken or invalid
 * @param {import("@hubsome/types").Slug} slug
 * @param {string[]} [whitelist]
 * @returns {boolean} if the requested slug is valid and can be assigned
 */
function validate(slug, whitelist) {
    /** @type {import("@hubsome/types").Setting} */
    const setting = core.cache.core.get("setting");
    routes.push(setting.core.link.backend.namespace);
    const reserved = [...functional, ...frontend, ...statics, ...routes];

    if (!slug) {
        throw "invalid empty value"
    }

    if (invalidCharacter.test(slug)) {
        throw "invalid character";
    }

    if (
        reserved.some(function (reservedItem) {
            return reservedItem === slug && ((whitelist && !whitelist.includes(slug)) ?? true);
        })
    ) {
        throw "reserved";
    }

    if (siteMap.size > 0) {
        for (const [key, value] of siteMap.entries()) {
            if (key !== slug) {
                continue
            }
            throw `${value._resource} with slug '${key}' already exists`;
        }
    }

    if (aliasMap.size > 0) {
        for (const [key, value] of aliasMap.entries()) {
            if (key !== slug) {
                continue;
            }
            throw `slug '${key}' already used by resource '${value}'`;
        }
    }

    return true;
}

/**
 * separates the locale information part of the url from the actual params
 * @param {string} requestPath
 * @param {string} localeAssigned
 * @returns {string[] | null} an array of the url params
 */
function getRouteItem(requestPath, localeAssigned) {
    // get the requested path with possibly containg locale, collection and slug
    const regex = new RegExp(
        `^${localeAssigned}${/\//g.test(requestPath) ? "\/" : ""}`,
        "g"
    );
    // get all others items of the url and cut off the locale string
    const routeItem = requestPath.replace(regex, "").split("/");
    return routeItem.length === 1 && routeItem[0] === "" ? null : routeItem;
}

/**
 * @typedef {object} RouteItemExtract
 * @property {import("@hubsome/types").Slug | null} slug the validated slug associated to the request
 * @property {string[] | null} param if the requested slug allows params, an array of the found params is created
 * @property {boolean} valid indicates wether the requested slug, if present, is valid; if false, a 404 error should be thrown
 */

/**
 * gets the slug and optional params from an url
 * @param {string[] | null} routeItem
 * @returns {RouteItemExtract}
 */
function extractFromRouteItem(routeItem) {
    /** @type {string | null} */
    let slug = null;
    let param = null;
    let valid = true;
    if (!routeItem) {
        return {
            slug,
            param,
            valid
        };
    }
    const isDirectSiteCall =
        siteMap.has(routeItem.at(-1)) || aliasMap.has(routeItem.at(-1));
    if (isDirectSiteCall) {
        slug = routeItem.at(-1) ?? null;
        return {
            slug,
            param,
            valid
        };
    }
    let index = routeItem.length - 1;
    while (index >= 0) {
        const siteToFind = siteMap.get(routeItem.at(index));
        if (siteToFind && siteToFind.param_allow) {
            slug = routeItem.at(index) ?? null;
            param = routeItem.slice(index + 1);
            break;
        }
        index--;
    }
    if (!slug) {
        valid = false;
    }
    return {
        slug,
        param,
        valid
    };
}

export { validate, extractFromRouteItem, getRouteItem };
