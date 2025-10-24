import type { Setting, SettingThemeView } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";

export default async function (
    viewMappingData: SettingThemeView["mapping"],
    type: "view" | "layout"
): Promise<SettingThemeView> {
    const viewSettingCurrent = await database.setting.theme.view.get();
    if (type && viewSettingCurrent.mapping) {
        const mappingCleaned = viewSettingCurrent.mapping.filter(
            function (item) {
                return item.type !== type;
            }
        );
        if (viewMappingData) {
            for (const item of viewMappingData) {
                mappingCleaned.push(item);
            }
        }
        viewMappingData = mappingCleaned;
    }
    viewSettingCurrent.mapping = viewMappingData;
    await database.setting.theme.view.update(viewSettingCurrent);
    await core.cache.core.initializeResource("setting");
    await core.cache.session.rebuild();
    return core.cache.core.get<Setting>("setting").theme.view;
}
