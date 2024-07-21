import * as route from "../../route/index.js";
import { extend as sharedExtend } from "../shared/data.js";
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

async function extend(postItem) {
    try {
        await sharedExtend(postItem, "post", extendableResources)
        postItem.url = route.site.getUrl(postItem, null, "post");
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