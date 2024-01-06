import { get, updateAvailable } from "../../../database/setting/core/language.js";
const database = {
    setting: {
        core: {
            language: {
                get,
                updateAvailable
            }
        }
    }
}

import { initializeDatabaseSetting } from "../../../core/cache/core.js";
import { rebuild } from "../../../core/cache/session.js";
const core = {
    cache: {
        core: {
            initializeDatabaseSetting
        },
        session: {
            rebuild
        }
    }
}

export default async function (languageData) {
    try {
        await database.setting.core.language.updateAvailable(languageData);
        await core.cache.core.initializeDatabaseSetting();
        const settingUpdated = await database.setting.core.language.get();
        await core.cache.session.rebuild();
        return settingUpdated
    } catch(error) {
        throw error
    }
}