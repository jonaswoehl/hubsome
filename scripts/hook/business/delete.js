import { remove } from "../../database/business/data.js";
import { removeBusiness as businessHasResourceAdvisorRemoveBusiness } from "../../database/business_has_resource/advisor.js";
import { removeBusiness as businessHasResourceTagRemoveBusiness } from "../../database/business_has_resource/tag.js";
const database = {
    business: {
        data: {
            remove
        }
    },
    businessHasResource: {
        advisor: {
            removeBusiness: businessHasResourceAdvisorRemoveBusiness
        },
        tag: {
            removeBusiness: businessHasResourceTagRemoveBusiness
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
        await database.businessHasResource.advisor.removeBusiness(uuid);
        await database.businessHasResource.tag.removeBusiness(uuid);
        await deleteForResource("business", uuid);
        await initializeDatabaseBusiness();
        await initializeDatabaseFile();
        await core.cache.session.rebuild();
        return true
    } catch (error) {
        throw error
    }
}