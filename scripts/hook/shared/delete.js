import { get, remove } from "../../database/shared/data.js";
const database = {
    shared: {
        data: {
            get,
            remove
        }
    }
}

import { initializeResource } from "../../core/cache/core.js";
import { rebuild } from "../../core/cache/session.js";
import deleteForResource from "../file/media/delete-for-resource.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
}

/**
 * 
 * @param {import("@hubsome/types").ResourceUUID} uuid 
 * @returns {Promise<void>}
 */
export default async function (uuid, resourceCode) {
    try {
        const sharedData = await database.shared.data.get(uuid, resourceCode);
        if (!sharedData) {
            throw `shared with uuid ${uuid} not found`
        }
        await database.shared.data.remove(uuid, resourceCode);
        await deleteForResource(resourceCode, uuid);
        for (const resource of ["file", "resource"]) {
            await initializeResource(resource)
        }
        await core.cache.session.rebuild();
    } catch(error) {
        throw error
    }
}
