import type { API, APIInsert } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import shared from "@src/scripts/shared/index.js";
import core from "@src/scripts/core/index.js";
import { InitConfig, mergeAllResourcesDefault, mergeResourceDefault } from "@src/scripts/database/api/data.js";
import { getApiCustomEndpointResourceKeyAll } from "@src/scripts/theme/active.js";

/**
 * creates an api - without a token, which is created on its own by `token/access/create`, so it can be
 * shown that one time
 */
export default async function (apiData: APIInsert): Promise<API> {
    const uuid = shared.uuid.create();
    apiData.uuid = uuid;
    // build default api config
    const config = new InitConfig();
    // build permissions based on default and custom api resources
    mergeAllResourcesDefault(config.resource);
    apiData.config = config;
    await database.api.data.create(apiData);
    await core.cache.core.initializeResource("api");
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey("api", "uuid", uuid);
}
