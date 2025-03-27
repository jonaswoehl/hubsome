import { create } from "../../database/role/data.js";
const database = {
    role: {
        data: {
            create
        }
    }
};
import { rebuild } from "../../core/cache/session.js";
import { getResourceByKey, addResource } from "../../core/cache/core.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
};
import { create as createUuid } from "../../shared/uuid.js";

/**
 *
 * @param {import("@hubsome/types").Role} roleData
 * @returns {Promise<import("@hubsome/types").Role>}
 */
export default async function (roleData) {
    try {
        const uuid = createUuid();
        roleData.uuid = uuid;
        await database.role.data.create(roleData);
        await addResource("role", uuid);
        await core.cache.session.rebuild();
        return getResourceByKey("role", "uuid", uuid);
    } catch (error) {
        throw error;
    }
}
