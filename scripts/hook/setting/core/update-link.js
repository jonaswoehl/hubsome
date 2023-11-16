import { updateRoot, updateCollection, get } from "../../../database/setting/core/link.js";
const database = {
    setting: {
        core: {
            link: {
                get,
                updateRoot,
                updateCollection
            }
        }
    }
}

import { initializeDatabasePage, initializeDatabasePost, initializeDatabaseSetting } from "../../../core/cache/core.js";
import { rebuild } from "../../../core/cache/session.js";
const core = {
    cache: {
        core: {
            initializeDatabasePage,
            initializeDatabasePost,
            initializeDatabaseSetting
        },
        session: {
            rebuild
        }
    }
}

export default async function (linkData) {
    try {
        await database.setting.core.link.updateRoot(linkData.root);
        await database.setting.core.link.updateCollection(linkData.collection);
        await core.cache.core.initializeDatabasePage();
        await core.cache.core.initializeDatabasePost();
        await core.cache.core.initializeDatabaseSetting();
        const settingUpdated = await database.setting.core.link.get();
        await core.cache.session.rebuild();
        return settingUpdated
    } catch(error) {
        throw error
    }
}