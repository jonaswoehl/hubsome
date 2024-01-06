import { update } from "../../database/section/data.js";
import { update as section_has_resourcePageUpdate } from "../../database/section_has_resource/page.js";
const database = {
    section: {
        data: {
            update
        }
    },
    section_has_resource: {
        page: {
            update: section_has_resourcePageUpdate
        }
    }
}

export default async function (sectionData) {
    await database.section.data.update(sectionData);
    await database.section_has_resource.page.update(sectionData.uuid, sectionData.item);
    return true
}