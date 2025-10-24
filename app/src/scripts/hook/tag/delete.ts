import type { ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";

export default async function (uuid: ResourceUUID): Promise<void> {
    await database.tag.data.remove(uuid);
    await core.cache.core.initializeResource("tag");
    await core.cache.session.rebuild();
}
