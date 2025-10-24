import type { Global } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";

export default async function (globalData: Global): Promise<Global> {
    const { uuid } = globalData;
    await database.global.data.update(globalData);
    await core.cache.core.updateResource("global", uuid);
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey("global", "uuid", uuid);
}
