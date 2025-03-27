import { create } from "../../database/global/data.js";
import { rebuild } from "../../core/cache/session.js";
import { getResourceByKey, addResource } from "../../core/cache/core.js";
import { create as createUuid } from "../../shared/uuid.js";

const database = {
    global: {
        data: {
            create
        }
    }
};

const core = {
    cache: {
        session: {
            rebuild
        }
    }
};

/**
 *
 * @param {import("@hubsome/types").Global} globalData
 * @param {object} [options]
 * @param {boolean} [options.cache_rebuild] skip rebuilding the core cache, can be helpful for performance improvements when batch creating
 * @returns {Promise<import("@hubsome/types").Global>}
 */
export default async function (globalData, options) {
    try {
        const uuid = createUuid();
        globalData.uuid = uuid;
        await database.global.data.create(globalData);
        if (options?.cache_rebuild === false) {
            return;
        }
        await addResource("global", uuid);
        await core.cache.session.rebuild();
        return getResourceByKey("global", "uuid", uuid);
    } catch (error) {
        throw error;
    }
}
