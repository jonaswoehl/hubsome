import { update } from "../../database/promotion/data.js";
import { updateExtendableResources } from "../../database/resource_has_resource/all.js";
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
    }
};
import { rebuild } from "../../core/cache/session.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
};
import { getResourceByKey, updateResource } from "../../core/cache/core.js";

/**
 *
 * @param {import("@hubsome/types").Promotion} promotionData
 * @returns {Promise<import("@hubsome/types").Promotion>}
 */
export default async function (promotionData) {
    try {
        const { uuid } = promotionData;
        await database.promotion.data.update(promotionData);
        await updateExtendableResources(
            "promotion",
            promotionData,
            extendableResources
        );
        if (promotionData?.field.length > 0) {
            for (const { code, value } of promotionData.field) {
                const fieldData = await database.field.data.getByCode(code, "promotion");
                if (!fieldData) {
                    throw `field with code ${code} not found`;
                }
                await database.field.shared.updateResourceField(
                    "promotion",
                    uuid,
                    value,
                    fieldData
                );
            }
        }
        await updateResource("promotion", uuid);
        await core.cache.session.rebuild();
        return getResourceByKey("promotion", "uuid", uuid);
    } catch (error) {
        throw error;
    }
}
