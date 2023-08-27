import { create } from "../../database/user/data.js";
import { create as createEvent } from "../../database/event/data.js";
import { getResourceByKey, initializeDatabaseUser } from "../../core/cache/core.js";
import { create as createUuid } from "../../shared/uuid.js";
const database = {
    event: {
        data: {
            create: createEvent
        }
    },
    user: {
        data: {
            create
        }
    }
}
import { rebuild } from "../../core/cache/session.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
}

export default async function (userData) {
    try {
        const uuid = createUuid();
        userData.uuid = uuid;
        await database.user.data.create(userData);
        await database.event.data.create("user", uuid, "create");
        await initializeDatabaseUser();
        await core.cache.session.rebuild();
        return getResourceByKey("user", "uuid", uuid)
    } catch(error) {
        throw error
    }
}