import type {
    ResourceUUID,
    Setting,
    SettingCoreSEO
} from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";

export default async function (
    seoData: SettingCoreSEO,
    updatedBy?: ResourceUUID | null
): Promise<SettingCoreSEO> {
    await database.setting.core.seo.update(seoData, updatedBy);
    await core.cache.core.initializeResource("setting");
    await core.cache.session.rebuild();
    return core.cache.core.get<Setting>("setting").core.seo;
}
