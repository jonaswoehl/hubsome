import { get, remove } from "../../database/api/data.js";
import { remove as removeToken } from "../../database/token/data.js";
import { removeResource } from "../../database/resource_has_resource/all.js";
const database = {
    api: {
        data: {
            get,
            remove
        }
    },
    resource_has_resource: {
        all: {
            removeResource
        }
    },
    token: {
        data: {
            remove: removeToken
        }
    }
};
import { rebuild } from "../../core/cache/session.js";
import { initializeResource } from "../../core/cache/core.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
};

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} uuid
 * @returns {Promise<void>}
 */
export default async function (uuid) {
    try {
        const apiData = await database.api.data.get(uuid);
        await database.token.data.remove(apiData.token_uuid);
        await database.api.data.remove(uuid);
        await database.resource_has_resource.all.removeResource("api", uuid);
        for (const resource of ["api", "token"]) {
            await initializeResource(resource);
        }
        await core.cache.session.rebuild();
    } catch (error) {
        throw error;
    }
}
