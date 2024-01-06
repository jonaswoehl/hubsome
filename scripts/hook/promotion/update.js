import { update } from "../../database/promotion/data.js";
import { update as promotion_has_resourceUpdate } from "../../database/promotion_has_resource/data.js";
import { getByCode } from "../../database/field/data.js";
import { updateResourceField } from "../../database/field/shared.js";
const database = {
    field: {
        data: {
            getByCode
        },
        shared: {
            updateResourceField
        }
    },
    promotion: {
        data: {
            update
        }
    },
    promotion_has_resource: {
        data: {
            update: promotion_has_resourceUpdate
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
        await database.promotion_has_resource.data.update(uuid, "article", promotionData.article);
        if (promotionData?.field.length > 0) {
            for (const { code, value } of promotionData.field) {
                const fieldData = await database.field.data.getByCode(code);
                if (!fieldData) {
                    throw `field with code ${code} not found`
                }
                await database.field.shared.updateResourceField("promotion", uuid, value, fieldData);
            }
        }
        await initializeDatabasePromotion();
        await core.cache.session.rebuild();
        return getResourceByKey("promotion", "uuid", uuid)
    } catch(error) {
        throw error
    }
}