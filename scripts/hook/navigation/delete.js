import { remove } from "../../database/navigation/data.js";
import {
    removeResource,
    getBySourceResourceAndCode
} from "../../database/resource_has_resource/all.js";
const database = {
    navigation: {
        data: {
            remove
        }
    },
    resource_has_resource: {
        all: {
            removeResource,
            getBySourceResourceAndCode
        }
    }
};
import { rebuild } from "../../core/cache/session.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
};
import { initializeResource } from "../../core/cache/core.js";
import sectionDelete from "../section/delete.js";
const hook = {
    "section/delete": sectionDelete
};

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} navigationUuid
 * @returns {Promise<void>}
 */
export default async function (navigationUuid) {
    await database.navigation.data.remove(navigationUuid);
    const sectionUuid =
        await database.resource_has_resource.all.getBySourceResourceAndCode(
            "navigation",
            navigationUuid,
            "section"
        );
    if (sectionUuid) {
        for (const uuid of sectionUuid) {
            await hook["section/delete"](uuid);
        }
    }
    await database.resource_has_resource.all.removeResource(
        "navigation",
        navigationUuid
    );
    await initializeResource("navigation");
    await core.cache.session.rebuild();
}
