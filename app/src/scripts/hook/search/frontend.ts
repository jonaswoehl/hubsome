import type {
    ResourceIdentifier,
    SearchOptions,
    SessionCache,
    SessionData,
    SessionId
} from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";
import shared from "@src/scripts/shared/index.js";
import { getSessionSlot } from "@src/scripts/session/member-template.js";
import { stripEditorRestricted } from "@src/scripts/editor/editor-card.js";
import { mergeSearchEntry } from "@src/scripts/search/entry.js";
import { getSearchEntry } from "@src/scripts/search/source.js";

/**
 * the value of a property as the search sees it - the template of a page or post without the content of its cards
 * "members only", which is in it for every audience
 */
function getSearchValue(item: Record<string, any>, property: string): unknown {
    const value = item[property];
    return property === "html" && typeof value === "string" ? stripEditorRestricted(value) : value;
}

export default async function (
    sessionId: SessionId,
    query: string,
    options?: SearchOptions
): Promise<Record<string, any>> {
    if (!query) {
        throw "no query parameter defined";
    }
    const sessionData = await database.session.data.getBySessionId(sessionId);
    if (!sessionData) {
        throw `no session data found for session ${sessionId}`;
    }
    if (!sessionData.data.issuer?.frontend) {
        throw "can not determine issuer of frontend session";
    }
    const cacheSession = core.cache.session.get(sessionId, "frontend", false);
    if (!cacheSession) {
        throw `no session cache for session ${sessionId} found`;
    }
    // @ts-ignore
    const cache: Record<ResourceIdentifier, any> = options?.core
        ? cacheSession
        : (cacheSession.session[
              getSessionSlot(sessionData.data.issuer.frontend.resource) as keyof SessionData
          ] ?? {});
    const result: Record<ResourceIdentifier, Set<Record<string, any>>> = {};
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
                    // excluded from the search in the backend (e.g. a page or a post)
                    if (cacheItem?.search_exclude === true) {
                        continue;
                    }
                    // check if the desired property is a searchable string and check if the query matches
                    const value = getSearchValue(cacheItem, targetPropertyItem);
                    if (
                        typeof value === "string" &&
                        value.toLowerCase().includes(query.toLowerCase())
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
        // an excerpt the theme makes of the template shows nothing of the content for members only
        resultSanitized[key] = Array.from(result[key] ?? []).map(item => (
            typeof item?.html === "string" && item.html !== getSearchValue(item, "html")
                ? { ...item, html: getSearchValue(item, "html") }
                : item
        ));
    }
    mergeSearchEntry(
        resultSanitized,
        await getSearchEntry("frontend", query, sessionId, options?.entry),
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

function getSearchProperty(resource: ResourceIdentifier): string[] {
    const property = [];
    switch (resource) {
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
