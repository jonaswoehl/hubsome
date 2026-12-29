import type { ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import { handleOnDelete } from "@src/scripts/hook/shared/on-delete.js";

export default async function (uuid: ResourceUUID): Promise<void> {
    await handleOnDelete("country", uuid);
    await database.country.data.remove(uuid);
    for (const resource of ["business", "country"]) {
        await core.cache.core.initializeResource(resource);
    }
    await core.cache.session.rebuild();
}
