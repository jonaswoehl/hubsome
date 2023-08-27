import { update } from "../../database/tag/data.js";
const database = {
    tag: {
        data: {
            update
        }
    }
}

import { rebuild } from "../../core/cache/session.js";
import { getResourceByKey, initializeDatabaseTag } from "../../core/cache/core.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
}

export default async function (tagData) {
    try {
        const {
            uuid
        } = tagData;
        await database.tag.data.update(tagData);
        await initializeDatabaseTag();
        await core.cache.session.rebuild();
        return getResourceByKey("tag", "uuid", uuid)
    } catch(error) {
        throw error
    }
}