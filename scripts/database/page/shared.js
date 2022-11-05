import * as pageHasResource from "../page_has_resource/index.js";
import * as setting from "../setting/index.js";
import * as route from "../../route/index.js";

const database = {
    pageHasResource: pageHasResource,
    setting: setting
}

function extend(pageItem) {
    return new Promise(async function(resolve, reject) {
        try {
            if (pageItem.audience !== null) {
                pageItem.audience = JSON.parse(pageItem.audience)
            }
            resolve(pageItem)
        } catch(error) {
            reject(error)
        }
    })
}

export {extend}