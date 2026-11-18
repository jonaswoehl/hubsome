import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import type { API, APIUpdate } from "@src/types/index.js";
import { assertApiMember } from "@src/scripts/api/guard.js";

export default async function (apiData: APIUpdate): Promise<API> {
    const { uuid } = apiData;
    assertApiMember(apiData);
    await database.api.data.update(apiData);
    await database.resource_has_resource.all.updateExtendableResources(
        "api",
        apiData,
        database.api.shared.getExtendableResources()
    );
    await core.cache.core.updateResource("api", apiData.uuid);
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey("api", "uuid", uuid);
}
