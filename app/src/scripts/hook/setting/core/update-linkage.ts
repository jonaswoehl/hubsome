import type {
    ResourceUUID,
    Setting,
    SettingCoreLinkage,
    SettingCoreLinkageRaw
} from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";

export default async function (
    linkageData: SettingCoreLinkageRaw,
    updatedby: ResourceUUID
): Promise<SettingCoreLinkage> {
    await database.setting.core.linkage.updateClient(
        linkageData.client,
        updatedby
    );
    await database.setting.core.linkage.updateServer(
        linkageData.server,
        updatedby
    );
    await core.cache.core.initializeResource("setting");
    await core.cache.session.rebuild();
    return core.cache.core.get<Setting>("setting").core.linkage;
}
