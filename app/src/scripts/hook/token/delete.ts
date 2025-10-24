import type { ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";

export default async function (tokenUuid: ResourceUUID): Promise<void> {
    await database.token.data.remove(tokenUuid);
    await core.cache.core.removeResource("token", tokenUuid);
    await core.cache.core.initializeResource("token");
    await core.cache.session.rebuild("backend");
}
