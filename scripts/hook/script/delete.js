import { get, remove } from "../../database/script/data.js";
import { removeResource } from "../../database/resource_has_resource/all.js";
const database = {
    script: {
        data: {
            get,
            remove
        }
    },
    resource_has_resource: {
        all: {
            removeResource
        }
    }
}

import { initializeDatabaseCookie, initializeDatabaseScript } from "../../core/cache/core.js";
import { rebuild } from "../../core/cache/session.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
}


export default async function (scriptUuid) {
    try {
        const scriptData = await database.script.data.get(scriptUuid);
        if (!scriptData) {
            throw `script with uuid ${scriptUuid} not found`
        }
        await database.script.data.remove(scriptUuid);
        await database.resource_has_resource.all.removeResource("script", scriptUuid);
        await initializeDatabaseScript();
        await initializeDatabaseCookie();
        await core.cache.session.rebuild();
        return true
    } catch(error) {
        throw error
    }
}