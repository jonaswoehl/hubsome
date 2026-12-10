import type { Navigation, NavigationInsert } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import shared from "@src/scripts/shared/index.js";

export default async function (
    navigationData: NavigationInsert
): Promise<Navigation> {
    shared.identifier.assert("navigation", navigationData.code);
    const uuid = await database.navigation.data.create(navigationData);
    await core.cache.core.addResource("navigation", uuid);
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey("navigation", "uuid", uuid);
}
