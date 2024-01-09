import * as section_has_resource from "../section_has_resource/index.js";
import * as page from "../page/index.js";
import * as navigation from "../navigation/index.js";
import { getResourceByKey } from "../../core/cache/core.js";

const database = {
    navigation,
    page,
    section_has_resource
}

async function extend(sectionItem) {
    try {
        sectionItem.item = await database.section_has_resource.data.getItems(sectionItem.uuid);
        if (sectionItem.item) {
            const extended = [];
            for (const { uuid, resource } of sectionItem.item) {
                const data = await database[resource].data.get(uuid);
                await database[resource].shared.extend(data)
                extended.push(data)
            }
            sectionItem.item = extended;
        }
        sectionItem._resource = "section";
        return sectionItem
    } catch(error) {
        throw error
    }
}

export {extend}