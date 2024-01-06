import { remove } from "../../database/business/data.js";
import { removeBusiness as business_has_resourceAdvisorRemoveBusiness } from "../../database/business_has_resource/advisor.js";
import { removeBusiness as business_has_resourceTagRemoveBusiness } from "../../database/business_has_resource/tag.js";
const database = {
    business: {
        data: {
            remove
        }
    },
    business_has_resource: {
        advisor: {
            removeBusiness: business_has_resourceAdvisorRemoveBusiness
        },
        tag: {
            removeBusiness: business_has_resourceTagRemoveBusiness
        }
    }
}
import { initializeDatabaseBusiness, initializeDatabaseFile } from "../../core/cache/core.js";
import { rebuild } from "../../core/cache/session.js";
import deleteForResource from "../file/media/delete-for-resource.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
}

export default async function (uuid) {
    try {
        await database.business.data.remove(uuid);
        await database.business_has_resource.advisor.removeBusiness(uuid);
        await database.business_has_resource.tag.removeBusiness(uuid);
        await deleteForResource("business", uuid);
        await initializeDatabaseBusiness();
        await initializeDatabaseFile();
        await core.cache.session.rebuild();
        return true
    } catch (error) {
        throw error
    }
}