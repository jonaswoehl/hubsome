import * as route from "../../route/index.js";
import * as post_has_resource from "../post_has_resource/index.js";
import * as advisor from "../advisor/index.js";
import * as tag from "../tag/index.js";
const database = {
    advisor,
    post_has_resource,
    tag
}

async function extend(postItem) {
    try {
        postItem.tag = await database.post_has_resource.data.get(postItem.uuid, "tag");
        if (postItem.tag) {
            const tagArray = [];
            for (const uuid of postItem.tag) {
                const data = await database.tag.data.get(uuid);
                await database.tag.shared.extend(data)
                tagArray.push(data)
            }
            postItem.tag = tagArray;
        }
        postItem.author = await database.post_has_resource.data.get(postItem.uuid, "advisor");
        if (postItem.author) {
            const authorArray = [];
            for (const uuid of postItem.author) {
                const data = await database.advisor.data.get(uuid);
                await database.advisor.shared.extend(data);
                authorArray.push(data)
            }
            postItem.author = authorArray;
        }
        postItem.url = await route.site.getUrl(postItem, null, "post");
        postItem._resource = "post";
        return postItem
    } catch(error) {
        throw error
    }
}

export { 
    extend 
}