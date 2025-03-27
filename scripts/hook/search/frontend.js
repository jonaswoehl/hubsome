import * as core from "../../core/index.js";
import * as database from "../../database/index.js";
import * as shared from "../../shared/index.js";

/**
 *
 * @param {import("@hubsome/types").SessionId} sessionId
 * @param {string} query
 * @param {object} [options]
 * @param {boolean} [options.core] wether to search in the core cache, defaults to the session cache
 * @param {import("@hubsome/types").ResourceIdentifier[]} [options.resource] an array of all resource identifiers that should be searched in
 * @param {number} [options.limit_resource] limit the result length per resource, if options.resource is provided
 * @param {string[]} [options.property] an array containing all properties that should be searched in
 * @returns {Promise<object>}
 */
export default async function (sessionId, query, options) {
    try {
        if (!query) {
            throw "no query parameter defined";
        }
        const sessionData =
            await database.session.data.getBySessionId(sessionId);
        const cacheSession = core.cache.session.get(
            sessionId,
            "frontend",
            false
        );
        const cache = options?.core
            ? cacheSession
            : cacheSession.session[sessionData.data.issuer.frontend.resource];
        const result = {};
        if (!shared.regex.validSearchCharacter.test(query)) {
            throw "invalid search query";
        }
        for (const parentKey in cache) {
            if (Array.isArray(cache[parentKey]) === false) {
                continue;
            }
            if (
                options?.resource &&
                options?.resource.includes(parentKey) === false
            ) {
                continue;
            }
            // initialize the set inside the results object
            // needs to be a set since an item can match for multiple properties (e.g. "name", "description" if they both contain the article name)
            // may be empty after the filtering if not matches where found
            result[parentKey] = new Set();
            // initialize the array that will hold all properties that will be filtered for
            const targetProperty =
                options?.property ?? getSearchProperty(parentKey);
            // iterate over the filterable properties to check for matches
            for (const targetPropertyItem of targetProperty) {
                // iterate over all searchable resources
                if (cache[parentKey] !== null) {
                    for (const cacheItem of cache[parentKey]) {
                        // check if the desired property is a searchable string and check if the query matches
                        if (
                            typeof cacheItem[targetPropertyItem] === "string" &&
                            cacheItem[targetPropertyItem]
                                .toLowerCase()
                                .includes(query.toLowerCase())
                        ) {
                            // if a match was found the respective item appended to the result object
                            result[parentKey].add(cacheItem);
                        }
                    }
                }
            }
            result[parentKey] = [...result[parentKey]];
        }
        if (options?.resource && options?.limit_resource) {
            for (const resource of options.resource) {
                result[resource].length = options.limit_resource;
            }
        }
        return result;
    } catch (error) {
        throw error;
    }
}

/**
 *
 * @param {string} resource
 * @returns {string[]}
 */
function getSearchProperty(resource) {
    const property = [];
    switch (resource) {
        case "advisor":
            property.push("uuid", "first_name", "last_name", "title");
            break;
        case "article":
            property.push("uuid", "reference_number", "name", "description");
            break;
        case "business":
            property.push("uuid", "reference_number", "alias", "name", "city");
            break;
        case "file":
            property.push("uuid", "name", "display_name", "description");
            break;
        case "page":
            property.push("uuid", "url", "title", "html", "slug");
            break;
        case "post":
            property.push("uuid", "url", "title", "html", "slug");
            break;
    }
    return property;
}
