import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import hook from "@src/scripts/hook/index.js";

import type { Business } from "@src/types/index.js";

export default async function (uuid: Business["uuid"]): Promise<void> {
    await database.business.data.remove(uuid);
    await database.resource_has_resource.all.removeResource("business", uuid);
    await hook["file/media/delete-for-resource"]("business", uuid, null, { event: false });
    for (const resource of ["business", "file"]) {
        await core.cache.core.initializeResource(resource);
    }
    await core.cache.session.rebuild();
}
