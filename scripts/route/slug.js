const functional = ["download", "signin", "signout"];
const frontend = ["index", "share"];
const statics = ["assets", "media"];
const routes = ["backend", "api", "@hubsome"];
import { siteMap } from "../../routes/frontend/site.js";

const invalidCharacter = /\s|,|_|\/|\.|[äÄöÖüÜß]/;
import { aliasMap } from "../../routes/frontend/site.js";

/**
 * checks if a given slug is free to use or already taken or invalid
 * @param {import("@hubsome/types").Slug} slug 
 * @returns {boolean} if the requested slug is valid and can be assigned
 */
function validate(slug) {
    const reserved = [...functional, ...frontend, ...statics, ...routes];

    if (reserved.some(function (reservedItem) {
        return reservedItem === slug
    })) {
        throw "reserved"
    }

    if (aliasMap.size > 0) {
        for (const [ key, value ] of aliasMap.entries()) {
             if (key !== slug) {
                continue
             }
             throw `slug ${key} already used by resource ${value}`
        }
    }
    
    if (invalidCharacter.test(slug)) {
        throw "invalid character"
    }
    return true
}

/**
 * separates the locale information part of the url from the actual params
 * @param {string} requestPath 
 * @param {string} localeAssigned 
 * @returns {string[] | null} an array of the url params
 */
function getRouteItem(requestPath, localeAssigned) {
    // get the requested path with possibly containg locale, collection and slug
    const regex = new RegExp(`^${localeAssigned}${/\//g.test(requestPath) ? "\/" : ""}`, "g");
    // get all others items of the url and cut off the locale string
    const routeItem = requestPath.replace(regex, "").split("/");
    return routeItem.length === 1 && routeItem[0] === "" ? null : routeItem
}

/**
 * gets the slug and optional params from an url
 * @param {string[] | null} routeItem 
 * @returns {{slug:import("@hubsome/types").Slug|null,param:string[]|null}}
 */
function extractFromRouteItem(routeItem) {
    /** @type {string | null} */
    let slug = null;
    let param = null;
    if (!routeItem) {
        return {
            slug,
            param
        }
    }
    const isDirectSiteCall = siteMap.has(routeItem.at(-1)) || aliasMap.has(routeItem.at(-1));
    if (isDirectSiteCall) {
        slug = routeItem.at(-1) ?? null;
        return {
            slug,
            param
        }
    }
    let index = routeItem.length - 1;
    while (index >= 0) {
        const siteToFind = siteMap.get(routeItem.at(index));
        if (siteToFind && siteToFind.param_allow) {
            slug = routeItem.at(index) ?? null;
            param = routeItem.slice(index + 1)
            break
        }
        index--
    }
    return {
        slug,
        param
    }
}

export { 
    validate, 
    extractFromRouteItem, 
    getRouteItem 
}