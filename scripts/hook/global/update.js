import { update } from "../../database/global/data.js";
import { rebuild } from "../../core/cache/session.js";
import { getResourceByKey, updateResource } from "../../core/cache/core.js";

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

/**
 * 
 * @param {import("@hubsome/types").Global} globalData 
 * @returns {Promise<import("@hubsome/types").Global>} the updated global dataset
 */
export default async function (globalData) {
    try {
        const {
            uuid
        } = globalData;
        await database.global.data.update(globalData);
        await updateResource("global", uuid);
        await core.cache.session.rebuild();
        return getResourceByKey("global", "uuid", uuid)
    } catch (error) {
        throw error
    }
}