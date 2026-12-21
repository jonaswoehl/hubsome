import type {
    ResourceUUID,
    Setting,
    SettingCoreRouter
} from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import { normalizeRouter } from "@src/scripts/route/redirect.js";

/**
 * replaces the redirects of the website - the switch, the automatic redirects and the list. every redirect is checked
 * (see `normalizeRouter`): a 422 for one that is not valid, two at the same path or redirects that lead in a circle
 */
export default async function (
    routerData: SettingCoreRouter,
    updatedBy?: ResourceUUID | null
): Promise<SettingCoreRouter> {
    const setting = core.cache.core.get<Setting>("setting");
    const router = normalizeRouter(routerData, setting?.core.link.backend.namespace);
    await database.setting.core.router.update(router, updatedBy);
    await core.cache.core.initializeResource("setting");
    // the sessions hold the settings they were built with - the backend shows the list from them
    await core.cache.session.rebuild();
    return core.cache.core.get<Setting>("setting").core.router;
}
