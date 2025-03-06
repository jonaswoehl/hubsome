import * as route from "../../route/index.js";
import { extend as sharedExtend } from "../shared/data.js";
import { minify as minifyJS } from "terser";
import CleanCss from "clean-css";
import { extendFieldData, markField } from "../field/shared.js";

/** @type {import("@hubsome/types").ExtendableResource[]} */
const extendableResources = [
    {
        resource: "advisor",
        code: "author"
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
 * @param {import("@hubsome/types").Post} postItem 
 * @returns {Promise<import("@hubsome/types").Post>}
 */
async function extend(postItem) {
    try {
        await sharedExtend(postItem, "post", extendableResources)
        postItem.url = route.site.getUrl(postItem, null, "post");
        try {
            const { code } = await minifyJS(postItem.js)
            postItem.js_minified = code ?? null;
        } catch(error) {
            postItem.js_minified = null;
        }
        try {
            const { styles: minified } = new CleanCss().minify(postItem.css);
            postItem.css_minified = minified;
        } catch(error) {
            postItem.css_minified = null;
        }
        markField("post", postItem);
        await extendFieldData(postItem);
        postItem._resource = "post";
        return postItem
    } catch(error) {
        throw error
    }
}

export { 
    extend,
    extendableResources
}