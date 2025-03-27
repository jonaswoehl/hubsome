import { update } from "../../../database/setting/core/access.js";
const database = {
    setting: {
        core: {
            access: {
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

export default async function (accessData, updatedBy) {
    await database.setting.core.access.update(accessData, updatedBy);
    await initializeResource("setting");
    await core.cache.session.rebuild();
    return true;
}
