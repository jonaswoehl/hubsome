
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

function extendWithResource(pageItem) {
    return new Promise(async function(resolve, reject) {
        try {
            pageItem.division = await database.pageHasResource.division.getDivision(pageItem.uuid);
            pageItem.file = await database.pageHasResource.file.getFile(pageItem.uuid);
            pageItem.membership = await database.pageHasResource.membership.getMembership(pageItem.uuid);
            pageItem.role = await database.pageHasResource.role.getRole(pageItem.uuid);
            pageItem.tag = await database.pageHasResource.tag.getTag(pageItem.uuid);
            pageItem.url = route.site.getUrl(pageItem);
            resolve(pageItem)
        } catch(error) {
            reject(error)
        }
    })
}

export {extend, extendWithResource}