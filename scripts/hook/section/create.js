import { create } from "../../database/section/data.js";
import { updateItems } from "../../database/section_has_resource/data.js";
import { create as navigation_has_resourceSectionCreate } from "../../database/navigation_has_resource/section.js";
import { create as createUuid } from "../../shared/uuid.js";
const shared = {
    uuid: {
        create: createUuid
    }
}
const database = {
    navigation_has_resource: {
        section: {
            create: navigation_has_resourceSectionCreate
        }
    },
    section: {
        data: {
            create
        }
    },
    section_has_resource: {
        data: {
            updateItems
        }
    }
}

export default async function (sectionData, navigationUuid) {
    if (!sectionData.uuid) {
        sectionData.uuid = shared.uuid.create()
    }
    await database.section.data.create(sectionData);
    await database.section_has_resource.data.updateItems(sectionData.uuid, sectionData.item);
    await database.navigation_has_resource.section.create(navigationUuid, sectionData.uuid);
    return true
}