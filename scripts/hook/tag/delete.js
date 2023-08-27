import { remove } from "../../database/tag/data.js";
const database = {
    tag: {
        data: {
            remove
        }
    }
}

import { rebuild } from "../../core/cache/session.js";
import { initializeDatabaseTag } from "../../core/cache/core.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
}

export default async function (uuid) {
    try {
        await database.tag.data.remove(uuid);
        await initializeDatabaseTag();
        await core.cache.session.rebuild();
        return true
    } catch(error) {
        throw error
    }
}