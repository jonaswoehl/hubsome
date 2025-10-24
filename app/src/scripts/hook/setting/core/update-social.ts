import type { Setting, SettingCoreSocial } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";

export default async function (
    socialData: SettingCoreSocial
): Promise<SettingCoreSocial> {
    await database.setting.core.social.update(socialData);
    await core.cache.core.initializeResource("setting");
    await core.cache.session.rebuild();
    return core.cache.core.get<Setting>("setting").core.social;
}
