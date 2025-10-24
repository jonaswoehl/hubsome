import type { Setting, SettingCoreBrand } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";

export default async function (
    brandData: SettingCoreBrand
): Promise<SettingCoreBrand> {
    await database.setting.core.brand.updateBusiness(brandData.business.uuid);
    await core.cache.core.initializeResource("setting");
    await core.cache.session.rebuild();
    return core.cache.core.get<Setting>("setting").core.brand;
}
