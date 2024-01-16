import { create as createBusiness } from "../../database/business/data.js";
import { create as createEvent } from "../../database/event/data.js";
import { create as createUuid } from "../../shared/uuid.js";
const database = {
    business: {
        data: {
            create: createBusiness
        }
    },
    event: {
        data: {
            create: createEvent
        }
    }
}
import { getResourceByKey, initializeDatabaseBusiness } from "../../core/cache/core.js";
import { rebuild } from "../../core/cache/session.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
}

export default async function (businessData, options) {
    try {
        const uuid = createUuid();
        businessData.uuid = uuid;
        await database.business.data.create(businessData);
        await database.event.data.create("business", uuid, "create");
        if (!options.cache_rebuild) {
            return
        }
        await initializeDatabaseBusiness();
        await core.cache.session.rebuild();
        return getResourceByKey("business", "uuid", uuid)
    } catch (error) {
        throw error
    }
}