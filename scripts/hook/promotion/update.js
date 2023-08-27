import { update } from "../../database/promotion/data.js";
const database = {
    promotion: {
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
import { getResourceByKey, initializeDatabasePromotion } from "../../core/cache/core.js";

export default async function (promotionData) {
    try {
        const {
            uuid
        } = promotionData;
        await database.promotion.data.update(promotionData);
        await initializeDatabasePromotion();
        await core.cache.session.rebuild();
        return getResourceByKey("promotion", "uuid", uuid)
    } catch(error) {
        throw error
    }
}