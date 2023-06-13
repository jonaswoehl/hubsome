import * as route from "../../route/index.js";
import * as postHasResource from "../post_has_resource/index.js";
const database = {
    postHasResource: postHasResource
}

async function extend(postItem) {
    try {
        postItem.tag = await database.postHasResource.tag.getTag(postItem.uuid);
        postItem.url = await route.site.getUrl(postItem, null, "post");
        return postItem
    } catch(error) {
        throw error
    }
}

export {extend}