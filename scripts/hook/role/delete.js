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
}

import { rebuild } from "../../core/cache/session.js";
import { initializeDatabaseComponent, initializeDatabaseRole, initializeDatabaseUser } from "../../core/cache/core.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
}

export default async function (uuid) {
    try {
        await database.role.data.remove(uuid);
        await database.resource_has_resource.all.removeResource("role", uuid);
        await initializeDatabaseRole();
        await initializeDatabaseComponent();
        await initializeDatabaseUser();
        await core.cache.session.rebuild();
        return true
    } catch(error) {
        throw error
    }
}