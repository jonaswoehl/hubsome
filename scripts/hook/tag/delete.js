import { remove } from "../../database/tag/data.js";
const database = {
    tag: {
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
        await database.tag.data.remove(uuid);
        await initializeResource("tag");
        await core.cache.session.rebuild();
    } catch (error) {
        throw error;
    }
}
