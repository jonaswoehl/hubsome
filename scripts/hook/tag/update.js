import { update } from "../../database/tag/data.js";
const database = {
    tag: {
        data: {
            update
        }
    }
}

import { rebuild } from "../../core/cache/session.js";
import { getResourceByKey, updateResource } from "../../core/cache/core.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
}

/**
 * 
 * @param {import("@hubsome/types").Tag} tagData 
 * @returns {Promise<import("@hubsome/types").Tag>}
 */
export default async function (tagData) {
    try {
        const {
            uuid
        } = tagData;
        await database.tag.data.update(tagData);
        await updateResource("tag", uuid);
        await core.cache.session.rebuild();
        return getResourceByKey("tag", "uuid", uuid)
    } catch(error) {
        throw error
    }
}