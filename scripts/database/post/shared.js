import * as route from "../../route/index.js";
import * as postHasResource from "../post_has_resource/index.js";
import * as user from "../user/index.js";
const database = {
    postHasResource,
    user
}

async function extend(postItem) {
    try {
        postItem.tag = await database.postHasResource.tag.getTag(postItem.uuid);
        postItem.url = await route.site.getUrl(postItem, null, "post");
        postItem._resource = "post";
        return postItem
    } catch(error) {
        throw error
    }
}

async function extendWithResource(postItem) {
    try {
        postItem.author = await database.postHasResource.user.getAuthor(postItem.uuid);
        if (postItem.author) {
            for (const author of postItem.author) {
                await database.user.shared.extend(author)
            }
        }
        return postItem
    } catch(error) {
        throw error
    }
}

export { extend, extendWithResource }