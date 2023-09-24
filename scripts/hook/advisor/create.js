import { create as createUuid } from "../../shared/uuid.js";
import { create as createAdvisor } from "../../database/advisor/data.js";
import { create as createEvent } from "../../database/event/data.js";
const database = {
    advisor: {
        data: {
            create: createAdvisor
        }
    },
    event: {
        data: {
            create: createEvent
        }
    }
}
import { getResourceByKey, initializeDatabaseAdvisor, initializeDatabaseBusiness, initializeDatabaseDivision } from "../../core/cache/core.js";
import { rebuild } from "../../core/cache/session.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
}

export default async function (advisorData) {
    try {
        const uuid = createUuid();
        advisorData.uuid = uuid;
        await database.advisor.data.create(advisorData);
        await database.event.data.create("advisor", uuid, "create");
        await initializeDatabaseAdvisor();
        await initializeDatabaseDivision();
        await initializeDatabaseBusiness();
        await core.cache.session.rebuild();
        return getResourceByKey("advisor", "uuid", uuid)
    } catch (error) {
        throw error
    }
}