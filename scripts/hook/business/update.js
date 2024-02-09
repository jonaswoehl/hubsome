import { update } from "../../database/business/data.js";
import { advisor as business_has_resourceAdvisor, tag as business_has_resourceTag } from "../../database/business_has_resource/index.js";
import { getByCode } from "../../database/field/data.js";
import { updateResourceField } from "../../database/field/shared.js";
const database = {
    business: {
        data: {
            update
        }
    },
    business_has_resource: {
        advisor: business_has_resourceAdvisor,
        tag: business_has_resourceTag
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
import { getResourceByKey, initializeDatabaseBusiness } from "../../core/cache/core.js";
const core = {
    cache: {
        core: {
            initializeDatabaseBusiness
        },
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
            advisor,
            tag
        } = businessData;
        await database.business.data.update(businessData);
        await database.business_has_resource.advisor.update(uuid, advisor);
        await database.business_has_resource.tag.update(uuid, tag);
        if (businessData?.field.length > 0) {
            for (const { code, value } of businessData.field) {
                const fieldData = await database.field.data.getByCode(code);
                if (!fieldData) {
                    throw `field with code ${code} not found`
                }
                await database.field.shared.updateResourceField("business", uuid, value, fieldData);
            }
        }
        await core.cache.core.initializeDatabaseBusiness();
        await core.cache.session.rebuild();
        linkage.server.triggerUpdate("business");
        return getResourceByKey("business", "uuid", uuid)
    } catch (error) {
        throw error
    }
}