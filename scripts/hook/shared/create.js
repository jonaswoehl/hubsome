import { create as createUuid } from "../../shared/uuid.js";
import { create as createShared } from "../../database/shared/data.js";
const database = {
    shared: {
        data: {
            create: createShared
        }
    }
}
import { getResourceByKey, initializeDatabaseResource } from "../../core/cache/core.js";
import { rebuild } from "../../core/cache/session.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
}


export default async function (sharedData, resourceCode) {
    try {
        const uuid = createUuid();
        sharedData.uuid = uuid;
        await database.shared.data.create(sharedData, resourceCode);
        await initializeDatabaseResource();
        await core.cache.session.rebuild();
        return getResourceByKey(resourceCode, "uuid", uuid)
    } catch(error) {
        throw error
    }
}