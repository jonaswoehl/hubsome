import { remove } from "../../database/user/data.js";
const database = {
    user: {
        data: {
            remove
        }
    }
};
import { rebuild } from "../../core/cache/session.js";
import { initializeResource } from "../../core/cache/core.js";
import deleteForResource from "../file/media/delete-for-resource.js";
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
        await database.user.data.remove(uuid);
        await deleteForResource("user", uuid);
        for (const resource of ["file", "role", "user"]) {
            await initializeResource(resource);
        }
        await core.cache.session.rebuild();
    } catch (error) {
        throw error;
    }
}
