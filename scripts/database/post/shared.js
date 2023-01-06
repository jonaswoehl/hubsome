import * as route from "../../route/index.js";

function extend(postItem) {
    return new Promise(function(resolve, reject) {
        try {
            postItem.url = route.site.getUrl(postItem);
            resolve(postItem)
        } catch(error) {
            reject(error)
        }
    })
}

export {extend}