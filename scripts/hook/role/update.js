import { getResourceByKey, initializeDatabaseComponent, initializeDatabaseRole, initializeDatabaseUser } from "../../core/cache/core.js";
import { update } from "../../database/role/data.js";
import { update as resourceHasResourceUpdate, updateExtendableResources } from "../../database/resource_has_resource/all.js";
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
}

import { rebuild } from "../../core/cache/session.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
}

export default async function (roleData) {
    try {
        const {
            uuid
        } = roleData;
        await database.role.data.update(roleData);
        await updateExtendableResources("role", roleData, extendableResources);
        await initializeDatabaseRole();
        await initializeDatabaseComponent();
        await initializeDatabaseUser();
        await core.cache.session.rebuild();
        return getResourceByKey("role", "uuid", uuid)
    } catch(error) {
        throw error
    }
}