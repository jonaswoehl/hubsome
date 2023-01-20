import * as route from "../../route/index.js";
import * as postHasResource from "../post_has_resource/index.js";
const database = {
    postHasResource: postHasResource
}

function extend(postItem) {
    return new Promise(async function(resolve, reject) {
        try {
            postItem.tag = await database.postHasResource.tag.getTag(postItem.uuid);
            postItem.url = route.site.getUrl(postItem);
            resolve(postItem)
        } catch(error) {
            reject(error)
        }
    })
}

export {extend}