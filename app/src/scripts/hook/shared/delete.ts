import type { ResourceIdentifier, ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import locale from "@src/scripts/locale/index.js";
import hook from "@src/scripts/hook/index.js";

export default async function (
    uuid: ResourceUUID,
    resourceCode: ResourceIdentifier
): Promise<void> {
    const sharedData = await database.shared.data.get(uuid, resourceCode);
    if (!sharedData) {
        throw `shared with uuid ${uuid} not found`;
    }
    await database.shared.data.remove(uuid, resourceCode);
    await hook["file/media/delete-for-resource"](resourceCode, uuid);
    for (const resource of ["file", "resource"]) {
        await core.cache.core.initializeResource(resource);
    }
    await locale.dictionary.removeResourceItem(resourceCode, uuid);
    await core.cache.session.rebuild();
}
