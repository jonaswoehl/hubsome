import { remove } from "../../database/section/data.js";
import { removeSection } from "../../database/section_has_resource/data.js";
import { removeSection as navigation_has_resourceRemoveSection } from "../../database/navigation_has_resource/section.js";
const database = {
    section: {
        data: {
            remove
        }
    },
    section_has_resource: {
        data: {
            removeSection
        }
    },
    navigation_has_resource: {
        data: {
            removeSection: navigation_has_resourceRemoveSection
        }
    }
}

export default async function (sectionUuid, navigationUuid) {
    await database.section.data.remove(sectionUuid);
    await database.section_has_resource.data.removeSection(sectionUuid);
    await database.navigation_has_resource.data.removeSection(navigationUuid, sectionUuid);
    return true
}