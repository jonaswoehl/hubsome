import type { API, Setting } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import shared from "@src/scripts/shared/index.js";

export default async function (apiData: API): Promise<API> {
    const { uuid } = apiData;
    const apiDataCurrent = await database.api.data.get(uuid);
    if (!apiDataCurrent) {
        throw `can not find api with uuid ${uuid}`;
    }
    await database.token.data.remove(apiDataCurrent.token_uuid);
    const setting = core.cache.core.get<Setting>("setting");
    const token = shared.token.create(setting.core.security.token.length);
    await database.token.data.create({
        resource: "api",
        resource_uuid: apiData.uuid,
        type: "access",
        token
    });
    const tokenCreated = await database.token.data.getByToken(token);
    if (!tokenCreated) {
        throw `can not find token ${token}`;
    }
    apiData.token_uuid = tokenCreated.uuid;
    await database.api.data.updateToken(apiData);
    for (const resource of ["api", "token"]) {
        await core.cache.core.initializeResource(resource);
    }
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey("api", "uuid", uuid);
}
