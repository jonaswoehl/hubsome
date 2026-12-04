import type { ExtendableResource, Post, PostRaw } from "@types";
import type { ResourceBase, ResourceReader } from "@types";
import verifyPolicy from "@src/scripts/hook/policy/verify.js";

import route from "@src/scripts/route/index.js";
import { extend as sharedExtend } from "@src/scripts/database/shared/data.js";
import shared from "@src/scripts/shared/index.js";
import setup from "@src/scripts/database/post/setup.js";
import { extendEditorColumns } from "@src/scripts/editor/editor.js";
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
    await extendEditorColumns(postItem, setup.column);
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

/** a policy (its own or one of its collections) lets the reader in - see `ResourceVisibility`. whether it is
 * published is checked before, for every resource */
export function isVisible(item: Record<string, unknown>, reader: ResourceReader): boolean {
    return verifyPolicy(item as unknown as ResourceBase, reader?.item as never, reader?.resource);
}
