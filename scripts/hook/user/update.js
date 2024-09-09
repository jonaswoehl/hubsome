import { getResourceByKey, initializeResource } from "../../core/cache/core.js";
import { update } from "../../database/user/data.js";
const database = {
    user: {
        data: {
            update
        }
    }
}
import { rebuild } from "../../core/cache/session.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
}

export default async function (userData) {
    try {
        const {
            uuid
        } = userData;
        await database.user.data.update(userData);
        for (const resource of ["user", "role"]) {
            await initializeResource(resource)
        }
        await core.cache.session.rebuild();
        return getResourceByKey("user", "uuid", uuid);
    } catch(error) {
        throw error
    }
}