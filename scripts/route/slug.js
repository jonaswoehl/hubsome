const functional = ["download", "signin", "signout"];
const frontend = ["index", "share"];
const statics = ["assets", "media"];
const routes = ["backend", "api"];

const invalidCharacter = /\s|,|_|\/|\.|[äÄöÖüÜß]/g;

function validate(slug) {
    const reserved = [...functional, ...frontend, ...statics, ...routes];
    // reserved keywords
    if (reserved.some(function (reservedItem) {
        return reservedItem === slug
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
    return routeItem.length === 1 && routeItem[0] === "" ? null : routeItem
}

function extractFromRouteItem(routeItem) {
    if (!routeItem) {
        return null
    }
    return routeItem[routeItem.length - 1]
}

export { validate, extractFromRouteItem, getRouteItem }