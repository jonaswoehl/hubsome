import { update } from "../../database/business/data.js";
import { getByCode } from "../../database/field/data.js";
import { updateResourceField } from "../../database/field/shared.js";
import { extendableResources } from "../../database/business/shared.js";
import { updateExtendableResources } from "../../database/resource_has_resource/all.js";
const database = {
    business: {
        data: {
            update
        }
    },
    field: {
        data: {
            getByCode
        },
        shared: {
            updateResourceField
        }
    }
};
import { rebuild } from "../../core/cache/session.js";
import { getResourceByKey, updateResource } from "../../core/cache/core.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
};
import { triggerUpdate } from "../../linkage/server.js";
const linkage = {
    server: {
        triggerUpdate
    }
};

/**
 *
 * @param {import("@hubsome/types").Business} businessData
 * @returns {Promise<import("@hubsome/types").Business>}
 */
export default async function (businessData) {
    try {
        const { uuid } = businessData;
        await database.business.data.update(businessData);
        await updateExtendableResources(
            "business",
            businessData,
            extendableResources
        );
        if (businessData.field && businessData?.field.length > 0) {
            for (const { code, value } of businessData.field) {
                const fieldData = await database.field.data.getByCode(code, "business");
                if (!fieldData) {
                    throw `field with code ${code} not found`;
                }
                await database.field.shared.updateResourceField(
                    "business",
                    uuid,
                    value,
                    fieldData
                );
            }
        }
        await updateResource("business", uuid);
        await core.cache.session.rebuild();
        linkage.server.triggerUpdate("business");
        return getResourceByKey("business", "uuid", uuid);
    } catch (error) {
        throw error;
    }
}
