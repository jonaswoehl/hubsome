import deleteForResource from "../file/media/delete-for-resource.js";

import { remove } from "../../database/promotion/data.js";
const database = {
    promotion: {
        data: {
            remove
        }
    }
};

import { rebuild } from "../../core/cache/session.js";
import { initializeResource } from "../../core/cache/core.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
};

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} uuid
 * @returns {Promise<void>}
 */
export default async function (uuid) {
    try {
        await database.promotion.data.remove(uuid);
        await deleteForResource("promotion", uuid);
        for (const resource of ["file", "promotion"]) {
            await initializeResource(resource);
        }
        await core.cache.session.rebuild();
    } catch (error) {
        throw error;
    }
}
