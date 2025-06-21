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
        resource: "policy",
        code: "policy"
    }
];

/**
 *
 * @param {import("@hubsome/types").Post} postItem
 * @returns {Promise<import("@hubsome/types").Post>}
 */
async function extend(postItem) {
    try {
        await sharedExtend(postItem, "post", extendableResources);
        postItem.url = route.site.getUrl(postItem, null, "post");
        try {
            postItem.js_minified = postItem.js ? await shared.minify.minifyJS(postItem.js) : null;
        } catch (error) {
            postItem.js_minified = null;
        }
        try {
            postItem.css_minified = postItem.css ? shared.minify.minifyCSS(postItem.css) : null;
        } catch (error) {
            postItem.css_minified = null;
        }
        markField("post", postItem);
        await extendFieldData(postItem);
        postItem._resource = "post";
        return postItem;
    } catch (error) {
        throw error;
    }
}

export { extend, extendableResources };
