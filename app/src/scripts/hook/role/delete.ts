import type { ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";

export default async function (uuid: ResourceUUID): Promise<void> {
    await database.role.data.remove(uuid);
    await database.resource_has_resource.all.removeResource("role", uuid);
    for (const resource of ["component", "role", "user"]) {
        await core.cache.core.initializeResource(resource);
    }
    await core.cache.session.rebuild();
}
