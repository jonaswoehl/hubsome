import { update } from "../../../database/setting/core/seo.js";
const database = {
    setting: {
        core: {
            seo: {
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

export default async function (seoData, updatedBy) {
    await database.setting.core.seo.update(seoData, updatedBy);
    await core.cache.core.initializeDatabaseSetting();
    await core.cache.session.rebuild();
    return true
}