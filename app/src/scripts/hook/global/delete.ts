import type { ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import locale from "@src/scripts/locale/index.js";
import { handleOnDelete } from "@src/scripts/hook/shared/on-delete.js";

export default async function (uuid: ResourceUUID): Promise<void> {
    await handleOnDelete("global", uuid);
    await database.global.data.remove(uuid);
    await core.cache.core.initializeResource("global");
    await locale.dictionary.syncGlobal(uuid);
    await core.cache.session.rebuild();
}
