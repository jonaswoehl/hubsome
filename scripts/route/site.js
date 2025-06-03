import { core as cacheCore } from "../core/cache/index.js";
const core = {
    cache: {
        core: cacheCore
    }
};
import * as locale from "../locale/index.js";

/**
 * gets the url including collection params for a given site
 * @param {import("@hubsome/types").Site} resourceData
 * @param {string} [localeRequest]
 * @param {"page" | "post"} [type]
 * @returns {string} the final url
 */
function getUrl(resourceData, localeRequest, type) {
    try {
        // input validation
        if (!resourceData) {
            throw "invalid resource data input";
        }
        /** @type {import("@hubsome/types").Collection[]} */
        const collection = core.cache.core.get("collection");
        if (!collection) {
            throw "no collections found"
        }
        const collectionSlugItem = [];
        switch (type) {
            case "post":
                const postDefaultCollection = collection.find(function(item) {
                    return item.default && item.type === "post"
                });
                if (!postDefaultCollection) {
                    throw "no default post collection found"
                }
                collectionSlugItem.push(postDefaultCollection.slug);
                break;
        }
        if (resourceData.collection) {
            for (const item of resourceData.collection) {
                if (!item.active) {
                    continue
                }
                collectionSlugItem.push(item.slug)
            }
        }
        // initialize the variable that may be overwritten with the collection slug, otherwise it remains an empty string
        // check if a collection was found for the page
        const collectionUrl =
            collectionSlugItem.length > 0
                ? `/${collectionSlugItem.join("/")}`
                : "";
        // compose the page url
        const url = `/${localeRequest ?? locale.request.getDefault()}${collectionUrl}${resourceData.slug !== "index" ? "/" + resourceData.slug : ""}`;
        return url;
    } catch (error) {
        throw `[route/site] error at getUrl(): ${error}`;
    }
}

/**
 * gets the url including collection params for a given resource
 * @param {object} resourceData
 * @param {string} [locale]
 * @returns {string} the final url
 */
function getResourceUrl(resourceData, locale) {
    try {
        if (!resourceData.slug) {
            throw "no slug defined";
        }
        if (!resourceData.page_uuid) {
            throw "no render page defined";
        }
        const pageData = core.cache.core.getResourceByKey(
            "page",
            "uuid",
            resourceData.page_uuid
        );
        const pageUrl = getUrl(pageData, locale);
        const url = `/${pageUrl.split("/").slice(1, -1).join("/")}/${resourceData.slug}`;
        return url;
    } catch (error) {
        throw error;
    }
}

export { getUrl, getResourceUrl };
