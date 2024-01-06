import { update } from "../../database/script/data.js";
import { update as script_has_resourceUpdate } from "../../database/script_has_resource/data.js";
const database = {
    script: {
        data: {
            update
        }
    },
    script_has_resourceUpdate: {
        data: {
            update: script_has_resourceUpdate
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
        await database.script_has_resourceUpdate.data.update(scriptData.uuid, "cookie", scriptData.cookie);
        await initializeDatabaseCookie();
        await initializeDatabaseScript();
        await core.cache.session.rebuild();
        return getResourceByKey("script", "uuid", uuid)
    } catch(error) {
        throw error
    }
}