import { initializeResource } from "../../../core/cache/core.js";
import { get, update } from "../../../database/setting/theme/view.js";
const database = {
    setting: {
        theme: {
            view: {
                get,
                update
            }
        }
    }
};

import { rebuild } from "../../../core/cache/session.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
};

export default async function (viewMappingData, type) {
    try {
        const viewSettingCurrent = await database.setting.theme.view.get();
        if (type && viewSettingCurrent.mapping) {
            const mappingCleaned = viewSettingCurrent.mapping.filter(
                function (item) {
                    return item.type !== type;
                }
            );
            for (const item of viewMappingData) {
                mappingCleaned.push(item);
            }
            viewMappingData = mappingCleaned;
        }
        viewSettingCurrent.mapping = viewMappingData;
        await database.setting.theme.view.update(viewSettingCurrent);
        await initializeResource("setting");
        await core.cache.session.rebuild();
        return true;
    } catch (error) {}
}
