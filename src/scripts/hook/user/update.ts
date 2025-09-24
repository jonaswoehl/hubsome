import type { ResourceUUID, User, UserUpdate } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";

export default async function (userData: UserUpdate): Promise<User> {
    const { uuid } = userData;
    await database.user.data.update(userData);
    await core.cache.core.updateResource("user", uuid);
    for (const resource of ["role"]) {
        await core.cache.core.initializeResource(resource);
    }
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey("user", "uuid", uuid);
}
