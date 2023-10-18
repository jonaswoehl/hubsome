import { update } from "../../database/cookie/data.js";
const database = {
    cookie: {
        data: {
            update
        }
    }
}

import { getResourceByKey, initializeDatabaseCookie } from "../../core/cache/core.js";
import { rebuild } from "../../core/cache/session.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
}

export default async function (cookieData) {
    try {
        if (!cookieData) {
            throw "no cookie data provided"
        }
        const { uuid } = cookieData;
        await database.cookie.data.update(cookieData);
        await initializeDatabaseCookie();
        await core.cache.session.rebuild();
        return getResourceByKey("cookie", "uuid", uuid)
    } catch(error) {
        throw error
    }
}