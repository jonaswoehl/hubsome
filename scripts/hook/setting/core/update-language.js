import { get, update } from "../../../database/setting/core/language.js";
import { updateLanguageAvailable } from "../../../database/locale/data.js";

const database = {
    locale: {
        data: {
            updateLanguageAvailable
        }
    },
    setting: {
        core: {
            language: {
                get,
                update
            }
        }
    }
};

import { initializeResource } from "../../../core/cache/core.js";
import { rebuild } from "../../../core/cache/session.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
};

export default async function (languageData) {
    try {
        await database.setting.core.language.update(languageData);
        await database.locale.data.updateLanguageAvailable();
        for (const resource of ["locale", "setting"]) {
            await initializeResource(resource);
        }
        const settingUpdated = await database.setting.core.language.get();
        await core.cache.session.rebuild();
        return settingUpdated;
    } catch (error) {
        throw error;
    }
}
