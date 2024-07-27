import { update } from "../../database/script/data.js";
import { update as resourceHasResourceUpdate } from "../../database/resource_has_resource/all.js";
const database = {
    script: {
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
import { initializeDatabaseScript, getResourceByKey, initializeDatabaseCookie } from "../../core/cache/core.js";
import { rebuild } from "../../core/cache/session.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
}

export default async function (scriptData) {
    try {
        const { uuid } = scriptData;
        await database.script.data.update(scriptData);
        for (const { resource, code } of extendableResources) {
            await database.resource_has_resource.all.update("script", uuid, code, scriptData[code].map(function(item) {
                return {
                    target_resource_uuid: item,
                    target_resource: resource
                }
            }))
        }
        await initializeDatabaseCookie();
        await initializeDatabaseScript();
        await core.cache.session.rebuild();
        return getResourceByKey("script", "uuid", uuid)
    } catch(error) {
        throw error
    }
}