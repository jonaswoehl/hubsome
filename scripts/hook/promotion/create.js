import { create } from "../../database/promotion/data.js";
const database = {
    promotion: {
        data: {
            create
        }
    }
}
import { create as createUuid } from "../../shared/uuid.js";
import { getResourceByKey, initializeDatabasePromotion } from "../../core/cache/core.js";
import { rebuild } from "../../core/cache/session.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
}

export default async function (promotionData) {
    try {
        const uuid = createUuid();
        promotionData.uuid = uuid;
        await database.promotion.data.create(promotionData);
        await initializeDatabasePromotion();
        await core.cache.session.rebuild();
        return getResourceByKey("promotion", "uuid", uuid)
    } catch(error) {
        throw error
    }
}