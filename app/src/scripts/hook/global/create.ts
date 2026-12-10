import type { Global, GlobalInsert } from "@types";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import shared from "@src/scripts/shared/index.js";
import locale from "@src/scripts/locale/index.js";

export default async function (
    globalData: GlobalInsert,
    options?: {
        /** skip rebuilding the core cache, can be helpful for performance improvements when batch creating */
        cache_rebuild?: boolean;
    }
) {
    shared.identifier.assert("global", globalData.code);
    const uuid = await database.global.data.create(globalData);
    if (options?.cache_rebuild === false) {
        return;
    }
    await core.cache.core.addResource("global", uuid);
    await locale.dictionary.syncGlobal(uuid);
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey<Global>("global", "uuid", uuid);
}
