import * as shared from "../shared/index.js";

const functional = ["download", "error", "signin", "signout", "media", "assets"];
const frontend = ["index", "status", "share"];
const invalidCharacter = /\s|,|_|\/|\.|[äÄöÖüÜß]/g;

function validate(slug) {
    const reserved = [...functional, ...frontend];
    // ----------
    // first check: reserved keywords
    // ----------
    if (reserved.some(function(reservedItem) {
        return reservedItem == slug
    })) {
        throw "reserved"
    }
    // ----------
    // second check: invalid characters
    // ----------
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
    return routeItem
}

function extract(requestPath, localeAssigned) {
    const routeItem = getRouteItem(requestPath, localeAssigned);
    // get the requested route/slug
    const slug = routeItem.pop();
    return slug
}

function extractFromRouteItem(routeItem) {
    // get the requested route/slug
    const slug = routeItem.pop();
    return slug
}

export {validate, extract, extractFromRouteItem, getRouteItem}