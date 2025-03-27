import { create } from "../../database/user/data.js";
import { create as createEvent } from "../../database/event/data.js";
import { getResourceByKey, addResource } from "../../core/cache/core.js";
import { create as createUuid } from "../../shared/uuid.js";
const database = {
    event: {
        data: {
            create: createEvent
        }
    },
    user: {
        data: {
            create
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

/**
 *
 * @param {import("@hubsome/types").User} userData
 * @returns {Promise<import("@hubsome/types").User>}
 */
export default async function (userData) {
    try {
        const uuid = createUuid();
        userData.uuid = uuid;
        await database.user.data.create(userData);
        await addResource("user", uuid);
        await core.cache.session.rebuild();
        return getResourceByKey("user", "uuid", uuid);
    } catch (error) {
        throw error;
    }
}
