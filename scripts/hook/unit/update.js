import { update } from "../../database/unit/data.js";
const database = {
    unit: {
        data: {
            update
        }
    }
}

import { rebuild } from "../../core/cache/session.js";
import { getResourceByKey, updateResource, initializeResource } from "../../core/cache/core.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
}

/**
 * 
 * @param {import("@hubsome/types").Unit} unitData 
 * @returns {Promise<import("@hubsome/types").Unit>}
 */
export default async function (unitData) {
    try {
        const {
            uuid
        } = unitData;
        await database.unit.data.update(unitData);
        await updateResource("unit", uuid);
        await initializeResource("article");
        await core.cache.session.rebuild();
        return getResourceByKey("unit", "uuid", uuid)
    } catch(error) {
        throw error
    }
}