import type { User, UserInsert } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";

export default async function (userData: UserInsert): Promise<User> {
    const uuid = await database.user.data.create(userData);
    await core.cache.core.addResource("user", uuid);
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey("user", "uuid", uuid);
}
