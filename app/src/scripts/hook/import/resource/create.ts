import type { ResourceIdentifier, UUID, User } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import { importRow } from "@src/scripts/hook/import/resource/row.js";
import { importQueue } from "@src/scripts/hook/import/resource/validate.js";
import { rebuildAliasMap } from "@src/routes/frontend/site.js";

/**
 * brings the caches up to date with the rows that were imported, and their images
 */
export async function refreshImport(resource: ResourceIdentifier): Promise<void> {
    for (const item of ["file", resource]) {
        await core.cache.core.initializeResource(item);
    }
    core.cache.media.initializeCache();
    rebuildAliasMap();
    await core.cache.session.rebuild();
}

export default async function (importUuid: UUID, userUuid: User["uuid"]) {
    const importData = importQueue.get(importUuid);
    if (!importData) {
        throw `uuid ${importUuid} not found in import queue`;
    }
    for (const row of importData.data) {
        try {
            await importRow(row, importData.resource, userUuid);
        } catch (error) {}
    }
    await refreshImport(importData.resource);
    importQueue.delete(importUuid);
}
