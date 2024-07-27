import { update } from "../../database/api/data.js";
import { update as resourceHasResourceUpdate } from "../../database/resource_has_resource/all.js";
import { extendableResources } from "../../database/api/shared.js";
const database = {
    api: {
        data: {
            update
        }
    },
    resource_has_resource: {
        all: {
            update: resourceHasResourceUpdate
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
        for (const { resource, code } of extendableResources) {
            await database.resource_has_resource.all.update("api", uuid, code, apiData[code].map(function(item) {
                return {
                    target_resource_uuid: item,
                    target_resource: resource
                }
            }))
        }
        await initializeDatabaseApi();
        await core.cache.session.rebuild();
        return getResourceByKey("api", "uuid", uuid)
    } catch (error) {
        throw error
    }
}