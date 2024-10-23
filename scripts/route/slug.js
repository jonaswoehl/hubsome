const functional = ["download", "signin", "signout"];
const frontend = ["index", "share"];
const statics = ["assets", "media"];
const routes = ["backend", "api"];
import { siteMap } from "../../routes/frontend/site.js";

const invalidCharacter = /\s|,|_|\/|\.|[äÄöÖüÜß]/;
import { aliasMap } from "../../routes/frontend/site.js";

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

function getRouteItem(requestPath, localeAssigned) {
    // get the requested path with possibly containg locale, collection and slug
    const regex = new RegExp(`^${localeAssigned}${/\//g.test(requestPath) ? "\/" : ""}`, "g");
    // get all others items of the url and cut off the locale string
    const routeItem = requestPath.replace(regex, "").split("/");
    return routeItem.length === 1 && routeItem[0] === "" ? null : routeItem
}

function extractFromRouteItem(routeItem) {
    let slug;
    let param;
    if (!routeItem) {
        slug = null
        return {
            slug,
            param
        }
    }
    const isDirectSiteCall = siteMap.has(routeItem.at(-1)) || aliasMap.has(routeItem.at(-1));
    if (isDirectSiteCall) {
        slug = routeItem.at(-1);
        return {
            slug,
            param
        }
    }
    let index = routeItem.length - 1;
    while (index >= 0) {
        const siteToFind = siteMap.get(routeItem.at(index));
        if (siteToFind && siteToFind.param_allow) {
            slug = routeItem.at(index)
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