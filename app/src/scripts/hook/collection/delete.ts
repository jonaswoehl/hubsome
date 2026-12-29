import type { ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import { handleOnDelete } from "@src/scripts/hook/shared/on-delete.js";

export default async function (uuid: ResourceUUID): Promise<void> {
    const collectionData = await database.collection.data.get(uuid);
    if (!collectionData) {
        throw `collection with uuid ${uuid} not found`;
    }
    await handleOnDelete("collection", uuid);
    await database.collection.data.remove(uuid);
    await database.resource_has_resource.all.removeResource("collection", uuid);
    for (const resource of ["collection", "page", "post"]) {
        await core.cache.core.initializeResource(resource);
    }
    await core.cache.session.rebuild();
}
