import { get, remove } from "../../database/script/data.js";
import { clear } from "../../database/script_has_resource/data.js";
const database = {
    script: {
        data: {
            get,
            remove
        }
    },
    script_has_resource: {
        data: {
            clear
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
        await database.script_has_resource.data.clear(scriptUuid, "cookie");
        await initializeDatabaseScript();
        await initializeDatabaseCookie();
        await core.cache.session.rebuild();
        return true
    } catch(error) {
        throw error
    }
}