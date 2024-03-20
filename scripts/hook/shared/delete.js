import { get, remove } from "../../database/shared/data.js";
const database = {
    shared: {
        data: {
            get,
            remove
        }
    }
}

import { initializeDatabaseFile, initializeDatabaseResource } from "../../core/cache/core.js";
import { rebuild } from "../../core/cache/session.js";
import deleteForResource from "../file/media/delete-for-resource.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
}


export default async function (uuid) {
    try {
        const sharedData = await database.shared.data.get(uuid);
        if (!sharedData) {
            throw `shared with uuid ${uuid} not found`
        }
        await database.shared.data.remove(uuid);
        await deleteForResource("member", uuid);
        await initializeDatabaseFile();
        await initializeDatabaseResource();
        await core.cache.session.rebuild();
        return true
    } catch(error) {
        throw error
    }
}
