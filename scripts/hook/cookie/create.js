import { create } from "../../database/cookie/data.js";
const database = {
    cookie: {
        data: {
            create
        }
    }
};
import { addResource } from "../../core/cache/core.js";
import { rebuild } from "../../core/cache/session.js";
import { getResourceByKey } from "../../core/cache/core.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
};
import { create as createUuid } from "../../shared/uuid.js";
const shared = {
    uuid: {
        create: createUuid
    }
};

/**
 *
 * @param {import("@hubsome/types").Cookie} cookieData
 * @returns {Promise<import("@hubsome/types").Cookie>}
 */
export default async function (cookieData) {
    try {
        const uuid = shared.uuid.create();
        cookieData.uuid = uuid;
        await database.cookie.data.create(cookieData);
        await addResource("cookie", uuid);
        await core.cache.session.rebuild();
        return getResourceByKey("cookie", "uuid", uuid);
    } catch (error) {
        throw error;
    }
}
