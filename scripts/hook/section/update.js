import { update } from "../../database/section/data.js";
import { updateItems } from "../../database/section_has_resource/data.js";
const database = {
    section: {
        data: {
            update
        }
    },
    section_has_resource: {
        data: {
            updateItems
        }
    }
}

export default async function (sectionData) {
    await database.section.data.update(sectionData);
    await database.section_has_resource.data.updateItems(sectionData.uuid, sectionData.item);
    return true
}