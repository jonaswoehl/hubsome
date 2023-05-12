import * as core from "../../core/index.js";
import * as database from "../../database/index.js";
import * as shared from "../../shared/index.js";

export default async function(sessionId, query, options) {
    try {
        if (!query) {
            throw "no query parameter defined"
        }
        const sessionData = await database.session.data.getBySessionId(sessionId);
        const cacheSession = core.cache.session.get(sessionId);
        const cache = options?.core ? cacheSession : cacheSession.session[sessionData.data.issuer.resource];
        const result = {};
        if (!shared.regex.validSearchCharacter.test(query)) {
            throw "invalid search query"
        } else {
            for (const parentKey in cache) {
                if (Array.isArray(cache[parentKey]) === false) {
                    continue
                }
                if (options?.resource && options?.resource.includes(parentKey) === false) {
                    continue
                }
                // initialize the set inside the results object
                // needs to be a set since an item can match for multiple properties (e.g. "name", "description" if they both contain the article name)
                // may be empty after the filtering if not matches where found
                result[parentKey] = new Set();
                // initialize the array that will hold all properties that will be filtered for
                const targetProperty = getSearchProperty(parentKey);
                // iterate over the filterable properties to check for matches
                for (const targetPropertyItem of targetProperty) {
                    // iterate over all searchable resources
                    if (cache[parentKey] !== null) {
                        for (const cacheItem of cache[parentKey]) {
                            // check if the desired property is a searchable string and check if the query matches
                            if (typeof cacheItem[targetPropertyItem] === "string" && cacheItem[targetPropertyItem].toLowerCase().includes(query.toLowerCase())) {
                                // if a match was found the respective item appended to the result object
                                result[parentKey].add(cacheItem)
                            }
                        }
                    }
                }
                result[parentKey] = [...result[parentKey]]
            }
        }
        if (options?.limit_resource) {
            for (const resource of options.resource) {
                result[resource].length = parseInt(options.limit_resource)
            }
        }
        return result
    } catch(error) {
        throw error
    }
}

/**
 * 
 */
function getSearchProperty(resource) {
    const property = [];
    switch (resource) {
        case "advisor":
            property.push("uuid", "first_name", "last_name", "title")
            break;
        case "article":
            property.push("uuid", "name", "reference_number", "description")
            break;
        case "article_group":
            property.push("name")
            break;
        case "business":
            property.push("uuid", "alias", "name", "city")
            break;
        case "file":
            property.push("uuid", "name", "display_name", "description")
            break;
        case "inquiry":
            property.push("uuid", "title")
            break;
        case "page":
            property.push("uuid", "url", "title", "html", "slug")
            break;
        case "post":
            property.push("uuid", "url", "title", "html", "slug")
            break;
    }
    return property
}