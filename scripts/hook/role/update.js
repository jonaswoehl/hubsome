import { getResourceByKey, initializeDatabaseComponent, initializeDatabaseRole, initializeDatabaseUser } from "../../core/cache/core.js";
import { update } from "../../database/role/data.js";
import { component } from "../../database/role_has_resource/index.js";

const database = {
    role: {
        data: {
            update
        }
    },
    role_has_resource: {
        component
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
        await database.role_has_resource.component.update(uuid, roleData.component);
        await initializeDatabaseRole();
        await initializeDatabaseComponent();
        await initializeDatabaseUser();
        await core.cache.session.rebuild();
        return getResourceByKey("role", "uuid", uuid)
    } catch(error) {
        throw error
    }
}