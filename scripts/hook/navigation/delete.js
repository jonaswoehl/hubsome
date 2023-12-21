import { remove } from "../../database/navigation/data.js";
import { getSectionUuid } from "../../database/navigation_has_resource/section.js";
const database = {
    navigation: {
        data: {
            remove
        }
    },
    navigation_has_resource: {
        section: {
            getSectionUuid
        }
    }
}
import { rebuild } from "../../core/cache/session.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
}
import { initializeDatabaseNavigation } from "../../core/cache/core.js";
import sectionDelete from "../section/delete.js";
const hook = {
    "section/delete": sectionDelete
}

export default async function (navigationUuid) {
    await database.navigation.data.remove(navigationUuid);
    const sectionUuid = await database.navigation_has_resource.section.getSectionUuid(navigationUuid);
    if (sectionUuid) {
        for (const uuid of sectionUuid) {
            await hook["section/delete"](uuid, navigationUuid)
        }
    }
    await initializeDatabaseNavigation();
    await core.cache.session.rebuild();
}