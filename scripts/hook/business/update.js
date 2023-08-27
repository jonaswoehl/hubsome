import { update } from "../../database/business/data.js";
import { advisor as businessHasResourceAdvisor, tag as businessHasResourceTag } from "../../database/business_has_resource/index.js";
const database = {
    business: {
        data: {
            update
        }
    },
    businessHasResource: {
        advisor: businessHasResourceAdvisor,
        tag: businessHasResourceTag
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


export default async function (businessData) {
    try {
        const {
            uuid,
            advisor,
            tag
        } = businessData;
        await database.business.data.update(businessData);
        await database.businessHasResource.advisor.update(uuid, advisor);
        await database.businessHasResource.tag.update(uuid, tag);
        await core.cache.core.initializeDatabaseBusiness();
        await core.cache.session.rebuild();
        return getResourceByKey("business", "uuid", uuid)
    } catch (error) {
        throw error
    }
}