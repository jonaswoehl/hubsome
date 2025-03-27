import { create } from "../../database/navigation/data.js";
const database = {
    navigation: {
        data: {
            create
        }
    }
};
import { create as createUuid } from "../../shared/uuid.js";
const shared = {
    uuid: {
        create: createUuid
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
import { getResourceByKey, addResource } from "../../core/cache/core.js";

/**
 *
 * @param {import("@hubsome/types").Navigation} navigationData
 * @returns {Promise<import("@hubsome/types").Navigation>}
 */
export default async function (navigationData) {
    const uuid = shared.uuid.create();
    navigationData.uuid = uuid;
    await database.navigation.data.create(navigationData);
    await addResource("navigation", uuid);
    await core.cache.session.rebuild();
    return getResourceByKey("navigation", "uuid", uuid);
}
