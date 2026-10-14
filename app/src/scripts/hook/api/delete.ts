import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import type { ResourceUUID } from "@src/types/index.js";

export default async function (uuid: ResourceUUID): Promise<void> {
    const apiData = await database.api.data.get(uuid);
    if (!apiData) {
        throw `can not find api with uuid ${uuid}`;
    }
    await database.token.data.destroyByResource("api", uuid, "access");
    await database.api.data.remove(uuid);
    await database.resource_has_resource.all.removeResource("api", uuid);
    for (const resource of ["api", "token"]) {
        await core.cache.core.initializeResource(resource);
    }
    await core.cache.session.rebuild();
}
