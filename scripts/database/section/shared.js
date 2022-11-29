import * as sectionHasResource from "../section_has_resource/index.js";


const database = {
    sectionHasResource: sectionHasResource
}

function extend(sectionItem) {
    return new Promise(async function(resolve, reject) {
        try {
            sectionItem.item = await database.sectionHasResource.page.getPage(sectionItem.uuid);
            resolve(sectionItem)
        } catch(error) {
            reject(error)
        }
    })
}

export {extend}