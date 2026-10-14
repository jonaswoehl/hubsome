import type { ResourceIdentifier, ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";

/**
 * deletes a token of any type
 */
export default async function (tokenUuid: ResourceUUID): Promise<void> {
    const tokenData = await database.token.data.get(tokenUuid);
    await database.token.data.remove(tokenUuid);
    await core.cache.core.removeResource("token", tokenUuid);
    await core.cache.core.initializeResource("token");
    
    /**
     * the resources whose cached records list their tokens - their cache is rebuilt along with the token
     * cache, so a deleted token disappears from them as well (e.g. `API.token`)
     */
    const resourceListingToken: ResourceIdentifier[] = ["api"];

    if (tokenData && resourceListingToken.includes(tokenData.resource)) {
        await core.cache.core.initializeResource(tokenData.resource);
    }
    await core.cache.session.rebuild("backend");
}
