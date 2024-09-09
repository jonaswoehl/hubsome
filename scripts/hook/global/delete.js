import { remove } from "../../database/global/data.js";
import { rebuild } from "../../core/cache/session.js";
import { initializeResource } from "../../core/cache/core.js";

const database = {
    global: {
        data: {
            remove
        }
    }
}

const core = {
    cache: {
        session: {
            rebuild
        }
    }
}

export default async function (uuid, ) {
    try {
        await database.global.data.remove(uuid);
        await initializeResource("global");
        await core.cache.session.rebuild();
        return true
    } catch (error) {
        throw error
    }
}