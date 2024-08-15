import { create } from "../../database/global/data.js";
import { rebuild } from "../../core/cache/session.js";
import { getResourceByKey, initializeDatabaseGlobal } from "../../core/cache/core.js";
import { create as createUuid } from "../../shared/uuid.js";

const database = {
    global: {
        data: {
            create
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

export default async function (globalData, options) {
    try {
        const uuid = createUuid();
        globalData.uuid = uuid;
        await database.global.data.create(globalData);
        if (options?.cache_rebuild === false) {
            return
        }
        await initializeDatabaseGlobal();
        await core.cache.session.rebuild();
        return getResourceByKey("global", "uuid", uuid)
    } catch (error) {
        throw error
    }
}