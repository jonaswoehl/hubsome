import { create } from "../../database/promotion/data.js";
const database = {
    promotion: {
        data: {
            create
        }
    }
};
import { create as createUuid } from "../../shared/uuid.js";
import { getResourceByKey, addResource } from "../../core/cache/core.js";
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
 * @param {import("@hubsome/types").Promotion} promotionData
 * @returns {Promise<import("@hubsome/types").Promotion>}
 */
export default async function (promotionData) {
    try {
        const uuid = createUuid();
        promotionData.uuid = uuid;
        await database.promotion.data.create(promotionData);
        await addResource("promotion", uuid);
        await core.cache.session.rebuild();
        return getResourceByKey("promotion", "uuid", uuid);
    } catch (error) {
        throw error;
    }
}
