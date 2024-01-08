import { updateServer, updateClient } from "../../../database/setting/core/linkage.js";
const database = {
    setting: {
        core: {
            linkage: {
                updateServer,
                updateClient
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

export default async function (linkageData, updatedby) {
    await database.setting.core.linkage.updateClient(linkageData.client, updatedby);
    await database.setting.core.linkage.updateServer(linkageData.server, updatedby);
    await core.cache.core.initializeDatabaseSetting();
    await core.cache.session.rebuild();
    return true
}