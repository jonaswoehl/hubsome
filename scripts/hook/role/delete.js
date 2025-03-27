import { remove } from "../../database/role/data.js";
import { removeResource } from "../../database/resource_has_resource/all.js";
const database = {
    role: {
        data: {
            remove
        }
    },
    resource_has_resource: {
        all: {
            removeResource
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
        await database.role.data.remove(uuid);
        await database.resource_has_resource.all.removeResource("role", uuid);
        for (const resource of ["component", "role", "user"]) {
            await initializeResource(resource);
        }
        await core.cache.session.rebuild();
    } catch (error) {
        throw error;
    }
}
