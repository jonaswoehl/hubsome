import type {
    ResourceUUID,
    Setting,
    SettingCoreImage
} from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import file from "@src/scripts/file/index.js";
import { resolve } from "@src/scripts/shared/issuer.js";

export default async function (
    sizeData: SettingCoreImage["size"],
    updatedBy?: ResourceUUID | null
): Promise<SettingCoreImage["size"]> {
    if (sizeData.length === 0) {
        throw "at least one media size must be defined";
    }
    const nameUsed = new Set<string>();
    for (const item of sizeData) {
        if (!item.name) {
            throw "a name must be defined for every media size";
        }
        if (nameUsed.has(item.name)) {
            throw `the media size name "${item.name}" is defined more than once`;
        }
        nameUsed.add(item.name);
        if (!item.width && !item.height) {
            throw `either a width or a height must be defined for media size "${item.name}"`;
        }
    }

    await database.setting.core.image.updateSize(sizeData);
    await core.cache.core.initializeResource("setting");
    await core.cache.session.rebuild();

    await file.media.migrateSize(sizeData, resolve(updatedBy, "updated_by"));
    await core.cache.core.initializeResource("file");
    core.cache.media.initializeCache();

    return core.cache.core.get<Setting>("setting").core.image.size;
}
