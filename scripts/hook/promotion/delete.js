import deleteForResource from "../file/media/delete-for-resource.js";

import { remove } from "../../database/promotion/data.js";
const database = {
    promotion: {
        data: {
            remove
        }
    }
}

import { rebuild } from "../../core/cache/session.js";
import { initializeDatabaseFile, initializeDatabasePromotion } from "../../core/cache/core.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
}

export default async function (uuid) {
    try {
        await database.promotion.data.remove(uuid);
        await deleteForResource("promotion", uuid);
        await initializeDatabasePromotion();
        await initializeDatabaseFile();
        await core.cache.session.rebuild();
        return true
    } catch(error) {
        throw error
    }
}