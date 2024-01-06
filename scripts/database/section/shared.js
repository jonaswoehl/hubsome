import * as section_has_resource from "../section_has_resource/index.js";
import * as page from "../page/index.js";

const database = {
    page,
    section_has_resource
}

async function extend(sectionItem) {
    try {
        sectionItem.item = await database.section_has_resource.page.getPage(sectionItem.uuid);
        if (sectionItem.item) {
            for (const item of sectionItem.item) {
                await database.page.shared.extend(item)
            }
        }
        sectionItem._resource = "section";
        return sectionItem
    } catch(error) {
        throw error
    }
}

export {extend}