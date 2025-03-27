import { getResourceByKey, addResource } from "../../core/cache/core.js";
import { create } from "../../database/unit/data.js";
const database = {
    unit: {
        data: {
            create
        }
    }
};
import { create as createUuid } from "../../shared/uuid.js";
import { rebuild } from "../../core/cache/session.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
};

/**
 *
 * @param {import("@hubsome/types").Unit} unitData
 * @returns {Promise<import("@hubsome/types").Unit>}
 */
export default async function (unitData) {
    try {
        const uuid = createUuid();
        unitData.uuid = uuid;
        await database.unit.data.create(unitData);
        await addResource("unit", uuid);
        await core.cache.session.rebuild();
        return getResourceByKey("unit", "uuid", uuid);
    } catch (error) {
        throw error;
    }
}
