import { remove } from "../../database/token/data.js";
const database = {
    token: {
        data: {
            remove
        }
    }
};

import { rebuild } from "../../core/cache/session.js";
import {
    getResourceByKey,
    initializeResource,
    removeResource
} from "../../core/cache/core.js";
const core = {
    cache: {
        core: {
            getResourceByKey,
            removeResource,
            initializeResource
        },
        session: {
            rebuild
        }
    }
};

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} tokenUuid
 * @returns {Promise<void>}
 */
export default async function (tokenUuid) {
    try {
        await database.token.data.remove(tokenUuid);
        await core.cache.core.removeResource("token", tokenUuid);
        await core.cache.core.initializeResource("token");
        await core.cache.session.rebuild("backend");
    } catch (error) {
        throw error;
    }
}
