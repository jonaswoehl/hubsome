import * as route from "../../route/index.js";
import { extend as sharedExtend } from "../shared/data.js";
import * as shared from "../../shared/index.js";
import { extendFieldData, markField } from "../field/shared.js";

/** @type {import("@hubsome/types").ExtendableResource[]} */
const extendableResources = [
    {
        resource: "collection",
        code: "collection"
    },
    {
        resource: "tag",
        code: "tag"
    },
    {
        resource: "policy",
        code: "policy"
    }
];

/**
 *
 * @param {import("@hubsome/types").Page} pageItem
 * @returns {Promise<import("@hubsome/types").Page>}
 */
async function extend(pageItem) {
    try {
        await sharedExtend(pageItem, "page", extendableResources);
        pageItem.url = route.site.getUrl(pageItem);
        try {
            pageItem.js_minified = pageItem.js ? await shared.minify.minifyJS(pageItem.js) : null;
        } catch (error) {
            pageItem.js_minified = null;
        }
        try {
            pageItem.css_minified = pageItem.css ? shared.minify.minifyCSS(pageItem.css) : null;
        } catch (error) {
            pageItem.css_minified = null;
        }
        markField("page", pageItem);
        await extendFieldData(pageItem);
        pageItem._resource = "page";
        return pageItem;
    } catch (error) {
        throw error;
    }
}

export { extend, extendableResources };
