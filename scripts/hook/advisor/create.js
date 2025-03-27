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
};
import { getResourceByKey, initializeResource } from "../../core/cache/core.js";
import { rebuild } from "../../core/cache/session.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
};

export default async function (advisorData) {
    try {
        const uuid = createUuid();
        advisorData.uuid = uuid;
        await database.advisor.data.create(advisorData);
        for (const resource of ["advisor", "division", "business"]) {
            await initializeResource(resource);
        }
        await core.cache.session.rebuild();
        return getResourceByKey("advisor", "uuid", uuid);
    } catch (error) {
        throw error;
    }
}
