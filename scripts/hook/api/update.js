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
import { getResourceByKey, initializeDatabaseApi } from "../../core/cache/core.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
}

export default async function (apiData) {
    try {
        const {
            uuid
        } = apiData;
        await database.api.data.update(apiData);
        await updateExtendableResources("api", apiData, extendableResources);
        await initializeDatabaseApi();
        await core.cache.session.rebuild();
        return getResourceByKey("api", "uuid", uuid)
    } catch (error) {
        throw error
    }
}