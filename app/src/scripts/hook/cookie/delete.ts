import type { Cookie, ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import { handleOnDelete } from "@src/scripts/hook/shared/on-delete.js";

export default async function (cookieUuid: ResourceUUID): Promise<void> {
    const cookieData = await database.cookie.data.get(cookieUuid);
    if (!cookieData) {
        throw `cookie with uuid ${cookieUuid} not found`;
    }
    await handleOnDelete("cookie", cookieUuid);
    await database.cookie.data.remove(cookieUuid);
    await core.cache.core.initializeResource<Cookie>("cookie");
    await core.cache.session.rebuild();
}
