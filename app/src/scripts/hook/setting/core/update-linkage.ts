import type {
    LinkageClientTokenCreated,
    ResourceUUID,
    Setting,
    SettingCoreLinkage,
    SettingCoreLinkageRaw
} from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";

/**
 * stores the linkage settings - a new client gets a token of its own, which is returned in plain
 * text that one time, so it can be handed to the other instance
 */
export default async function (
    linkageData: SettingCoreLinkageRaw,
    updatedby: ResourceUUID
): Promise<{ linkage: SettingCoreLinkage; token_created: LinkageClientTokenCreated[] }> {
    const tokenCreated = await database.setting.core.linkage.updateClient(
        linkageData.client,
        updatedby
    );
    await database.setting.core.linkage.updateServer(
        linkageData.server,
        updatedby
    );
    // a client gets a token of its own, which shows up at its api
    for (const resource of ["token", "api", "setting"]) {
        await core.cache.core.initializeResource(resource);
    }
    await core.cache.session.rebuild();
    return {
        linkage: core.cache.core.get<Setting>("setting").core.linkage,
        token_created: tokenCreated
    };
}
