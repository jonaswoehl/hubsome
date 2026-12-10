import core from "@src/scripts/core/index.js";
import locale from "@src/scripts/locale/index.js";
import { getSiteHtml } from "./inject.js";
import type {
    Collection,
    HTTPResponse,
    Page,
    Site,
    Slug
} from "@src/types/index.js";

/**
 * the collections of a site as the part of its address in front of its slug, e.g. `/blog` - empty
 * for a site in none
 */
export function getCollectionPath(
    resourceData: Site,
    type?: "page" | "post"
): string {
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
            if (!item.published) {
                continue;
            }
            collectionSlugItem.push(item.slug);
        }
    }
    return collectionSlugItem.length > 0 ? `/${collectionSlugItem.join("/")}` : "";
}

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
        const prefix = locale.request.getUrlPrefix(localeRequest ?? locale.request.getDefault());
        const url = `${prefix}${getCollectionPath(resourceData, type)}${resourceData.slug !== "index" ? "/" + resourceData.slug : ""}`;
        return url || "/";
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
}, localeRequest?: string | null) {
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
    // the slug of the item takes the place of the one of the page it is rendered by
    const prefix = locale.request.getUrlPrefix(localeRequest ?? locale.request.getDefault());
    return `${prefix}${getCollectionPath(pageData)}/${resourceData.slug}`;
}

/**
 * renders a view of the theme with the head of `getSiteHeader` and sends it (`getSiteHtml` of `route/inject`) - as
 * `res.render` without a callback does
 */
export function send(res: HTTPResponse, view: string, options: Record<string, any>): void {
    res.render(view, options, function (error: Error | null, html?: string) {
        if (error) {
            return res.req.next?.(error);
        }
        res.send(getSiteHtml(html ?? ""));
    });
}
