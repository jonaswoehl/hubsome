import { updateBusiness, get } from "../../../database/setting/core/brand.js";
const database = {
    setting: {
        core: {
            brand: {
                get,
                updateBusiness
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

export default async function (brandData) {
    try {
        await database.setting.core.brand.updateBusiness(
            brandData.business.uuid
        );
        await initializeResource("setting");
        await core.cache.session.rebuild();
        const brandDataUpdated = await database.setting.core.brand.get();
        return brandDataUpdated;
    } catch (error) {
        throw error;
    }
}
