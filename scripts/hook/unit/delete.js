import { remove } from "../../database/unit/data.js";
const database = {
    unit: {
        data: {
            remove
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
        await database.unit.data.remove(uuid);
        for (const resource of ["unit", "article"]) {
            await initializeResource(resource);
        }
        await core.cache.session.rebuild();
    } catch (error) {
        throw error;
    }
}
