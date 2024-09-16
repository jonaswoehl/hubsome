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
}
import { rebuild } from "../../core/cache/session.js";
import { getResourceByKey, initializeResource, updateResource } from "../../core/cache/core.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
}
import { triggerUpdate } from "../../linkage/server.js";
const linkage = {
    server: {
        triggerUpdate
    }
}

export default async function (businessData) {
    try {
        const {
            uuid,
        } = businessData;
        await database.business.data.update(businessData);
        await updateExtendableResources("business", businessData, extendableResources);
        if (businessData?.field.length > 0) {
            for (const { code, value } of businessData.field) {
                const fieldData = await database.field.data.getByCode(code);
                if (!fieldData) {
                    throw `field with code ${code} not found`
                }
                await database.field.shared.updateResourceField("business", uuid, value, fieldData);
            }
        }
        await updateResource("business", uuid);
        for (const resource of ["vacancy"]) {
            await initializeResource(resource)
        }
        await core.cache.session.rebuild();
        linkage.server.triggerUpdate("business");
        return getResourceByKey("business", "uuid", uuid)
    } catch (error) {
        throw error
    }
}