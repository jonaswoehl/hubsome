import type {
    ResourceUUID,
    Setting,
    SettingCoreAccess
} from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";

export default async function (
    accessData: SettingCoreAccess,
    updatedBy?: ResourceUUID | null
) {
    await database.setting.core.access.update(accessData, updatedBy);
    await core.cache.core.initializeResource("setting");
    await core.cache.session.rebuild();
    return core.cache.core.get<Setting>("setting").core.access;
}
