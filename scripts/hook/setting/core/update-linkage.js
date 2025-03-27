import {
    updateServer,
    updateClient
} from "../../../database/setting/core/linkage.js";
const database = {
    setting: {
        core: {
            linkage: {
                updateServer,
                updateClient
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

export default async function (linkageData, updatedby) {
    await database.setting.core.linkage.updateClient(
        linkageData.client,
        updatedby
    );
    await database.setting.core.linkage.updateServer(
        linkageData.server,
        updatedby
    );
    await initializeResource("setting");
    await core.cache.session.rebuild();
    return true;
}
