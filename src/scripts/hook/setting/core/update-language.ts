import type {
    Setting,
    SettingCoreLanguage,
    SettingCoreLanguageRaw
} from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";

export default async function (
    languageData: SettingCoreLanguageRaw
): Promise<SettingCoreLanguage> {
    await database.setting.core.language.update(languageData);
    await database.locale.data.updateLanguageAvailable();
    for (const resource of ["locale", "setting"]) {
        await core.cache.core.initializeResource(resource);
    }
    await core.cache.session.rebuild();
    return core.cache.core.get<Setting>("setting").core.language;
}
