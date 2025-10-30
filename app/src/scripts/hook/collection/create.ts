import type { Collection, CollectionInsert } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";

export default async function (collectionData: CollectionInsert): Promise<Collection> {
    const uuid = await database.collection.data.create(collectionData);
    await core.cache.core.addResource("collection", uuid);
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey<Collection>(
        "collection",
        "uuid",
        uuid
    );
}
