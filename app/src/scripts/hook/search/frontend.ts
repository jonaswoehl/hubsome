import type {
    ResourceIdentifier,
    SearchOptions,
    SessionCache,
    SessionData,
    SessionId
} from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";
import { rankItems } from "@src/scripts/search/rank.js";
import { getSessionSlot } from "@src/scripts/session/member-template.js";
import { stripEditorRestricted } from "@src/scripts/editor/editor-card.js";
import { mergeSearchEntry } from "@src/scripts/search/entry.js";
import { getSearchEntry } from "@src/scripts/search/source.js";
import { validSearchCharacter } from "@src/scripts/shared/regex.js";

/**
 * the value of a property as the search sees it - the template of a page or post without the content of its cards
 * "members only", which is in it for every audience
 */
function getSearchValue(item: Record<string, any>, property: string): unknown {
    const value = item[property];
    return property === "html" && typeof value === "string" ? stripEditorRestricted(value) : value;
}

/** how much a hit in a property counts - 1 for every other one, e.g. the content */
const propertyWeight: Record<string, number> = {
    title: 10,
    name: 10,
    display_name: 10,
    alias: 8,
    reference_number: 8,
    slug: 4,
    url: 3,
    meta_description: 3,
    excerpt_html: 3,
    description_html: 2
};

/**
 * searches what the visitor may read - an item is found when every word of the query is in it, whatever the order, the
 * case, the accents or the spelling of an umlaut (see search/rank.ts). each list starts with what fits best, `_score`
 * says how well
 */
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
    if (!validSearchCharacter.test(query)) {
        throw "invalid search query";
    }
    const resultSanitized: Record<ResourceIdentifier, Record<string, any>[]> = {};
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
        const targetProperty = options?.property ?? getSearchProperty(parentKey);
        // excluded from the search in the backend (e.g. a page or a post)
        const items = (cache[parentKey] as Record<string, any>[]).filter(item => item?.search_exclude !== true);
        resultSanitized[parentKey] = rankItems(items, query, item => Object.fromEntries(
            targetProperty.map(property => [property, { value: getSearchValue(item, property), weight: propertyWeight[property] ?? 1 }])
        )).map(({ item, score }) => ({
            ...item,
            // an excerpt the theme makes of the template shows nothing of the content for members only
            ...(typeof item.html === "string" ? { html: getSearchValue(item, "html") } : {}),
            _score: Math.round(score * 100) / 100
        }));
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
            property.push("uuid", "reference_number", "name", "description", "description_html");
            break;
        case "business":
            property.push("uuid", "reference_number", "alias", "name", "city");
            break;
        case "file":
            property.push("uuid", "name", "display_name", "description");
            break;
        case "page":
            property.push("uuid", "url", "title", "html", "slug", "meta_description");
            break;
        case "post":
            property.push("uuid", "url", "title", "html", "slug", "meta_description", "excerpt_html");
            break;
    }
    return property;
}
