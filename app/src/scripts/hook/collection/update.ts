import type { Collection, CollectionUpdate } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";

export default async function (
    collectionData: CollectionUpdate
): Promise<Collection> {
    const { uuid } = collectionData;
    await database.collection.data.update(collectionData);
    await database.resource_has_resource.all.updateExtendableResources(
        "collection",
        collectionData,
        database.collection.shared.extendableResources
    );
    await core.cache.core.updateResource("collection", uuid);
    for (const resource of ["page", "post"]) {
        await core.cache.core.initializeResource(resource);
    }
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey<Collection>(
        "collection",
        "uuid",
        uuid
    );
}
