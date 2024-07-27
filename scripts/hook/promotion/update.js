import { update } from "../../database/promotion/data.js";
import { update as resourceHasResourceUpdate } from "../../database/resource_has_resource/all.js";
import { extendableResources } from "../../database/promotion/shared.js";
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
    resource_has_resource: {
        all: {
            update: resourceHasResourceUpdate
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
        for (const { resource, code } of extendableResources) {
            await database.resource_has_resource.all.update("promotion", uuid, code, promotionData[code].map(function(item) {
                return {
                    target_resource_uuid: item,
                    target_resource: resource
                }
            }))
        }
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