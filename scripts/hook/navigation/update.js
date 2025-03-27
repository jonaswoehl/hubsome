import { getResourceByKey, updateResource } from "../../core/cache/core.js";
import { rebuild } from "../../core/cache/session.js";
import { update } from "../../database/navigation/data.js";
import { getBySourceResourceAndCode } from "../../database/resource_has_resource/all.js";

const database = {
    navigation: {
        data: {
            update
        }
    },
    resource_has_resource: {
        all: {
            getBySourceResourceAndCode
        }
    }
};
const core = {
    cache: {
        session: {
            rebuild
        }
    }
};

import sectionExists from "../section/exists.js";
import sectionUpdate from "../section/update.js";
import sectionCreate from "../section/create.js";
import sectionDelete from "../section/delete.js";
const hook = {
    "section/create": sectionCreate,
    "section/delete": sectionDelete,
    "section/exists": sectionExists,
    "section/update": sectionUpdate
};

/**
 *
 * @param {import("@hubsome/types").Navigation} navigationData
 * @returns {Promise<import("@hubsome/types").Navigation>}
 */
export default async function (navigationData) {
    await database.navigation.data.update(navigationData);
    const sectionUuidOriginal =
        await database.resource_has_resource.all.getBySourceResourceAndCode(
            "navigation",
            navigationData.uuid,
            "section"
        );
    if (navigationData.section) {
        for (const section of navigationData.section) {
            if (section.uuid) {
                section.updated_by = navigationData.updated_by;
                await hook["section/update"](section);
            } else {
                section.created_by = navigationData.updated_by;
                await hook["section/create"](section, navigationData.uuid);
            }
        }
    }
    if (sectionUuidOriginal) {
        for (const uuidOriginal of sectionUuidOriginal) {
            const stillInNavigation =
                navigationData.section?.some(function (item) {
                    return item.uuid === uuidOriginal;
                }) ?? false;
            if (stillInNavigation) {
                continue;
            }
            await hook["section/delete"](uuidOriginal);
        }
    }
    await updateResource("navigation", navigationData.uuid);
    await core.cache.session.rebuild();
    return getResourceByKey("navigation", "uuid", navigationData.uuid);
}
