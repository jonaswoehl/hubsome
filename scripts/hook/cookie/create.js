import { create } from "../../database/cookie/data.js";
const database = {
    cookie: {
        data: {
            create
        }
    }
}
import { initializeDatabaseCookie } from "../../core/cache/core.js";
import { rebuild } from "../../core/cache/session.js";
import { getResourceByKey } from "../../core/cache/core.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
}
import { create as createUuid } from "../../shared/uuid.js";
const shared = {
    uuid: {
        create: createUuid
    }
}

export default async function (cookieData) {
    try {
        const uuid = shared.uuid.create();
        cookieData.uuid = uuid;
        await database.cookie.data.create(cookieData);
        await initializeDatabaseCookie();
        await core.cache.session.rebuild();
        return getResourceByKey("cookie", "uuid", uuid)
    } catch(error) {
        throw error
    }
}