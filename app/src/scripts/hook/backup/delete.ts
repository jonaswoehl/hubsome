import type { ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import hook from "@src/scripts/hook/index.js";

/**
 * deletes a database backup, including its underlying backup file
 */
export default async function (backupUuid: ResourceUUID): Promise<void> {
    const backupData = await database.backup.data.get(backupUuid);
    if (!backupData) {
        throw `backup with uuid ${backupUuid} not found`;
    }
    await hook["file/shared/delete"](backupData.file_uuid, {
        cache_rebuild: false
    });
    await database.backup.data.remove(backupUuid);
    for (const resource of ["backup", "file"]) {
        await core.cache.core.initializeResource(resource);
    }
    await core.cache.session.rebuild();
}
