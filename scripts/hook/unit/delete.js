import { remove } from "../../database/unit/data.js";
const database = {
    unit: {
        data: {
            remove
        }
    }
}

import { rebuild } from "../../core/cache/session.js";
import { initializeResource } from "../../core/cache/core.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
}

export default async function (uuid) {
    try {
        await database.unit.data.remove(uuid);
        for (const resource of ["unit", "article"]) {
            await initializeResource(resource)
        }
        await core.cache.session.rebuild();
        return true
    } catch(error) {
        throw error
    }
}