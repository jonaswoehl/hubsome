import { update } from "../../database/global/data.js";
import { rebuild } from "../../core/cache/session.js";
import { getResourceByKey, initializeDatabaseGlobal } from "../../core/cache/core.js";

const database = {
    global: {
        data: {
            update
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

export default async function (globalData, ) {
    try {
        const {
            uuid
        } = globalData;
        await database.global.data.update(globalData);
        await initializeDatabaseGlobal();
        await core.cache.session.rebuild();
        return getResourceByKey("global", "uuid", uuid)
    } catch (error) {
        throw error
    }
}