import { getResourceByKey, initializeDatabaseNavigation } from "../../core/cache/core.js";
import { rebuild } from "../../core/cache/session.js";
import { update } from "../../database/navigation/data.js";
import { getSectionUuid } from "../../database/navigation_has_resource/section.js";
const database = {
    navigation: {
        data: {
            update
        }
    },
    navigation_has_resource: {
        section: {
            getSectionUuid
        }
    }
}
const core = {
    cache: {
        session: {
            rebuild
        }
    }
}

import setSection from "./set-section.js";
import sectionExists from "../section/exists.js";
import sectionUpdate from "../section/update.js";
import sectionCreate from "../section/create.js";
import sectionDelete from "../section/delete.js";
const hook = {
    "navigation/set-section": setSection,
    "section/create": sectionCreate,
    "section/delete": sectionDelete,
    "section/exists": sectionExists,
    "section/update": sectionUpdate
}

export default async function (navigationData) {
    await database.navigation.data.update(navigationData);
    console.log(navigationData)
    const sectionUuidOriginal = await database.navigation_has_resource.section.getSectionUuid(navigationData.uuid);
    for (const section of navigationData.section) {
        if (section.uuid) {
            section.updated_by = navigationData.updated_by;
            await hook["section/update"](section)
        } else {
            section.created_by = navigationData.updated_by;
            await hook["section/create"](section, navigationData.uuid);
        }
    }
    for (const uuidOriginal of sectionUuidOriginal) {
        const stillInNavigation = navigationData.section.some(function(item) {
            return item.uuid === uuidOriginal
        })
        if (stillInNavigation) {
            continue
        }
        await hook["section/delete"](uuidOriginal, navigationData.uuid);
    }
    // await hook["navigation/set-section"](navigationData.uuid, navigationData.section);
    await initializeDatabaseNavigation();
    await core.cache.session.rebuild();
    return getResourceByKey("navigation", "uuid", navigationData.uuid)
}