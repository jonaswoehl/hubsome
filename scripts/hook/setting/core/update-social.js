import { get, update } from "../../../database/setting/core/social.js";
const database = {
    setting: {
        core: {
            social: {
                get,
                update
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

export default async function (socialData) {
    try {
        await database.setting.core.social.update(socialData);
        await core.cache.core.initializeDatabaseSetting();
        await core.cache.session.rebuild();
        const socialDataUpdated = await database.setting.core.social.get();
        return socialDataUpdated
    } catch(error) {
        throw error
    }
}