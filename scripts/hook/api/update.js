import { update } from "../../database/api/data.js";
import { updateExtendableResources } from "../../database/resource_has_resource/all.js";
import { extendableResources } from "../../database/api/shared.js";
const database = {
    api: {
        data: {
            update
        }
    }
}
import { rebuild } from "../../core/cache/session.js";
import { getResourceByKey, updateResource } from "../../core/cache/core.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
}

/**
 * 
 * @param {import("@hubsome/types").API} apiData 
 * @returns {Promise<import("@hubsome/types").API>} the updated api dataset taken from the core cache
 */
export default async function (apiData) {
    try {
        const {
            uuid
        } = apiData;
        await database.api.data.update(apiData);
        await updateExtendableResources("api", apiData, extendableResources);
        await updateResource("api", apiData.uuid);
        await core.cache.session.rebuild();
        return getResourceByKey("api", "uuid", uuid)
    } catch (error) {
        throw error
    }
}