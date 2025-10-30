import type { API, APIInsert, Setting } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import shared from "@src/scripts/shared/index.js";
import core from "@src/scripts/core/index.js";

export default async function (apiData: APIInsert): Promise<API> {
    const uuid = shared.uuid.create();
    apiData.uuid = uuid;
    const setting = core.cache.core.get<Setting>("setting");
    const token = shared.token.create(setting.core.security.token.length);
    await database.token.data.create({
        resource: "api",
        resource_uuid: uuid,
        type: "access",
        token
    });
    const tokenCreated = await database.token.data.getByToken(token);
    if (!tokenCreated) {
        throw `can not get token ${token}`;
    }
    apiData.token_uuid = tokenCreated.uuid;
    await database.api.data.create(apiData);
    for (const resource of ["api", "token"]) {
        await core.cache.core.initializeResource(resource);
    }
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey("api", "uuid", uuid);
}
