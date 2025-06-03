import * as route from "../../route/index.js";
import { extend as sharedExtend } from "../shared/data.js";
import { minify as minifyJS } from "terser";
import CleanCss from "clean-css";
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
            const { code } = await minifyJS(pageItem.js);
            pageItem.js_minified = code ?? null;
        } catch (error) {
            pageItem.js_minified = null;
        }
        try {
            const { styles: minified } = new CleanCss().minify(pageItem.css);
            pageItem.css_minified = minified;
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
