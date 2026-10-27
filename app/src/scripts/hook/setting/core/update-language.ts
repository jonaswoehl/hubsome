import type {
    Setting,
    SettingCoreLanguage,
    SettingCoreLanguageRaw
} from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";

import { initialize } from "../../../helper/localize.js";
const helper = {
    localize: {
        initialize
    }
};

export default async function (
    languageData: SettingCoreLanguageRaw
): Promise<SettingCoreLanguage> {
    await database.setting.core.language.update(languageData);
    await database.locale.data.updateLanguageAvailable();
    for (const resource of ["locale", "setting", "page", "post"]) {
        await core.cache.core.initializeResource(resource);
    }
    // a newly enabled language needs its localized caches and its column in the ui dictionary,
    // otherwise every list is empty for a session in that language until the next boot
    await core.cache.core.buildLocaleCache();
    await helper.localize.initialize();
    await core.cache.session.rebuild();
    return core.cache.core.get<Setting>("setting").core.language;
}
