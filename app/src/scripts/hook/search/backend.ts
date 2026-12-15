import type {
    CoreResource,
    Resource,
    ResourceIdentifier,
    SearchOptions
} from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import shared from "@src/scripts/shared/index.js";
import { mergeSearchEntry } from "@src/scripts/search/entry.js";
import { getSearchEntry } from "@src/scripts/search/source.js";

export default async function (
    query: string,
    options?: SearchOptions
): Promise<Record<string, any[]>> {
    if (!query) {
        throw "no query parameter defined";
    }
    const cache: Record<ResourceIdentifier, any> = {};
    for (const resource of core.cache.core.cache.keys()) {
        cache[resource] = core.cache.core.get(resource);
    }
    const result: Record<ResourceIdentifier, Set<Record<string, any>>> = {};
    if (!shared.regex.validSearchCharacter.test(query)) {
        throw "invalid search query";
    }
    for (const parentKey in cache) {
        if (Array.isArray(cache[parentKey]) === false) {
            continue;
        }
        if (options?.resource && !options.resource.includes(parentKey)) {
            continue;
        }
        // initialize the set inside the results object
        // needs to be a set since an item can match for multiple properties (e.g. "name", "description" if they both contain the article name)
        // may be empty after the filtering if not matches where found
        result[parentKey] = new Set();
        // initialize the array that will hold all properties that will be filtered for
        const targetProperty = options?.property ?? getSearchProperty();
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
    }
    let resultSanitized: Record<ResourceIdentifier, Record<string, any>[]> = {};
    for (const key in result) {
        resultSanitized[key] = Array.from(result[key] ?? []);
    }
    mergeSearchEntry(
        resultSanitized,
        await getSearchEntry("backend", query, options?.session_id ?? null, options?.entry),
        options?.resource
    );
    if (options?.limit_resource && options?.resource) {
        for (const resource of options.resource) {
            // cut to the limit - a list that is shorter stays as it is, instead of being filled up with empty slots
            if (!resultSanitized[resource] || resultSanitized[resource].length <= options.limit_resource) {
                continue;
            }
            resultSanitized[resource].length = options.limit_resource;
        }
    }
    return resultSanitized;
}

function getSearchProperty(): string[] {
    const property: Set<string> = new Set();
    for (const item of [
        "uuid",
        "reference_number",
        "first_name",
        "last_name",
        "name",
        "description",
        // the text of the editor columns (e.g. of a page, a cookie, a payment method)
        "description_html",
        "title",
        "html",
        "slug",
        "url"
    ]) {
        property.add(item);
    }
    const resources = core.cache.core.get<Resource>("resource");
    if (resources) {
        for (const resource of resources) {
            if (!resource.identifier) {
                continue;
            }
            property.add(resource.identifier);
        }
    }
    return [...property];
}
