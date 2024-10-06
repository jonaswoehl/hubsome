import { remove } from "../../database/tax_rate/data.js";
const database = {
    tax_rate: {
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
        await database.tax_rate.data.remove(uuid);
        for (const resource of ["tax_rate", "article"]) {
            await initializeResource(resource)
        }
        await core.cache.session.rebuild();
        return true
    } catch(error) {
        throw error
    }
}