import type { ResourceIdentifier, ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";

export default async function (
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID,
    options?: {
        /** skip rebuilding the core cache, can be helpful for performance improvements when batch creating */
        cache_rebuild?: boolean;
    }
): Promise<void> {
    const cartAll = await database.cart.all.getByResource(
        resource,
        resourceUuid
    );
    if (!cartAll) {
        return;
    }
    for (const item of cartAll) {
        await database.resource_has_resource.all.removeResource(
            "cart",
            item.uuid
        );
        await database.cart.data.remove(item.uuid);
    }
    await core.cache.core.initializeResource("cart");
    await core.cache.session.updateSessionResourceCart(resourceUuid, resource);
    if (options && options.cache_rebuild === false) {
        return;
    }
    await core.cache.session.rebuild();
}
