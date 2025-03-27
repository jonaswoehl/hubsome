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
        const setting = core.cache.core.get("setting");
        const collectionSlugItem = [];
        switch (type) {
            case "post":
                const collectionPostSlugIndex =
                    setting.core.link.collection.findIndex(function (item) {
                        return item.default && item.type === "post";
                    });
                collectionSlugItem.push(
                    setting.core.link.collection[collectionPostSlugIndex].slug
                );
                break;
        }
        if (resourceData.tag) {
            for (const resourceTagItem of resourceData.tag) {
                // check if the current page item has a tag that marks a collection
                // iterate over all defined collections
                const collection = setting.core.link.collection.find(
                    function (collectionItem) {
                        return collectionItem.tag_uuid == resourceTagItem.uuid;
                    }
                );
                if (!collection) {
                    continue;
                }
                collectionSlugItem.push(collection.slug);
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
