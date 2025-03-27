import {
    getResourceByKey,
    updateResource,
    initializeResource
} from "../../core/cache/core.js";
import { update } from "../../database/role/data.js";
import {
    update as resourceHasResourceUpdate,
    updateExtendableResources
} from "../../database/resource_has_resource/all.js";
import { extendableResources } from "../../database/role/shared.js";
const database = {
    role: {
        data: {
            update
        }
    },
    resource_has_resource: {
        all: {
            update: resourceHasResourceUpdate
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
 * @param {import("@hubsome/types").Role} roleData
 * @returns {Promise<import("@hubsome/types").Role>}
 */
export default async function (roleData) {
    try {
        const { uuid } = roleData;
        await database.role.data.update(roleData);
        await updateExtendableResources("role", roleData, extendableResources);
        await updateResource("role", uuid);
        for (const resource of ["component", "user"]) {
            await initializeResource(resource);
        }
        await core.cache.session.rebuild();
        return getResourceByKey("role", "uuid", uuid);
    } catch (error) {
        throw error;
    }
}
