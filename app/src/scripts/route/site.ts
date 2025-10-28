import core from "@src/scripts/core/index.js";
import locale from "@src/scripts/locale/index.js";
import type {
    Collection,
    Page,
    SharedTemplate,
    Site,
    Slug
} from "@src/types/index.js";

/**
 * gets the url including collection params for a given site
 */
export function getUrl(
    resourceData: Site,
    localeRequest?: string | null,
    type?: "page" | "post"
) {
    try {
        // input validation
        if (!resourceData) {
            throw "invalid resource data input";
        }
        const collection = core.cache.core.get<Collection>("collection");
        if (!collection) {
            throw "no collections found";
        }
        const collectionSlugItem = [];
        switch (type) {
            case "post":
                const postDefaultCollection = collection.find(function (item) {
                    return item.default && item.type === "post";
                });
                if (!postDefaultCollection) {
                    throw "no default post collection found";
                }
                collectionSlugItem.push(postDefaultCollection.slug);
                break;
        }
        if (resourceData.collection) {
            for (const item of resourceData.collection) {
                if (!item.active) {
                    continue;
                }
                collectionSlugItem.push(item.slug);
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
 */
export function getResourceUrl(resourceData: {
    slug?: Slug;
    page_uuid?: string;
}, locale?: string) {
    if (!resourceData.slug) {
        throw "no slug defined";
    }
    if (!resourceData.page_uuid) {
        throw "no render page defined";
    }
    const pageData = core.cache.core.getResourceByKey<Page>(
        "page",
        "uuid",
        resourceData.page_uuid
    );
    const pageUrl = getUrl(pageData, locale);
    const url = `/${pageUrl.split("/").slice(1, -1).join("/")}/${resourceData.slug}`;
    return url;
}
