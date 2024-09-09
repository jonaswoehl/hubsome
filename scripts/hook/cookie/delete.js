import { get, remove } from "../../database/cookie/data.js";
const database = {
    cookie: {
        data: {
            get,
            remove
        }
    }
}

import { initializeResource } from "../../core/cache/core.js";
import { rebuild } from "../../core/cache/session.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
}


export default async function (cookieUuid) {
    try {
        const cookieData = await database.cookie.data.get(cookieUuid);
        if (!cookieData) {
            throw `cookie with uuid ${cookieUuid} not found`
        }
        await database.cookie.data.remove(cookieUuid);
        await initializeResource("cookie");
        await core.cache.session.rebuild();
        return true
    } catch(error) {
        throw error
    }
}