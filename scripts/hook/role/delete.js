import { remove } from "../../database/role/data.js";
const database = {
    role: {
        data: {
            remove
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
        await initializeDatabaseRole();
        await initializeDatabaseComponent();
        await initializeDatabaseUser();
        await core.cache.session.rebuild();
        return true
    } catch(error) {
        throw error
    }
}