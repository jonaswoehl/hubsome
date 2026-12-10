import type { Global, GlobalUpdate } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import shared from "@src/scripts/shared/index.js";
import locale from "@src/scripts/locale/index.js";

export default async function (globalData: GlobalUpdate): Promise<Global> {
    const { uuid } = globalData;
    shared.identifier.assert("global", globalData.code, { uuid: globalData.uuid });
    await database.global.data.update(globalData);
    await core.cache.core.updateResource("global", uuid);
    // the translations of its value - see `localize` of a global
    await locale.dictionary.syncGlobal(uuid);
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey("global", "uuid", uuid);
}
