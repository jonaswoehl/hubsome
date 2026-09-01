import type { ExtendableResource, Post, PostRaw } from "@types";

import route from "@src/scripts/route/index.js";
import { extend as sharedExtend } from "@src/scripts/database/shared/data.js";
import shared from "@src/scripts/shared/index.js";
import {
    extendFieldData,
    markField
} from "@src/scripts/database/field/shared.js";

export const extendableResources: ExtendableResource[] = [
    {
        resource: "collection",
        code: "collection"
    },
    {
        resource: "policy",
        code: "policy"
    },
    {
        resource: "tag",
        code: "tag"
    },
    {
        resource: "member",
        code: "author"
    }
];

export async function extend(postItem: PostRaw): Promise<Post> {
    await sharedExtend(postItem, "post", extendableResources);
    const { html, css, js } = await shared.convert.compileEditorContent(postItem.content);
    postItem.html = html;
    postItem.css = css;
    postItem.js = js;
    try {
        postItem.js_minified = postItem.js
            ? await shared.minify.minifyJS(postItem.js)
            : null;
    } catch (error) {
        postItem.js_minified = null;
    }
    try {
        postItem.css_minified = postItem.css
            ? shared.minify.minifyCSS(postItem.css)
            : null;
    } catch (error) {
        postItem.css_minified = null;
    }
    markField("post", postItem);
    await extendFieldData(postItem);
    postItem.url = route.site.getUrl(postItem as Post, null, "post");
    postItem._resource = "post";
    return postItem as Post;
}
