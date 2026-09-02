import type { API, Backup, ResourceUUID, SessionId, SharedTemplate } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import { filterInternalProperty } from "@src/routes/api/shared.js";
import hook from "@src/scripts/hook/index.js";

export default async function (
    apiData: API | null,
    sessionId: SessionId,
    uuid: ResourceUUID
): Promise<Backup | null> {
    if (arguments.length === 2) {
        apiData = null;
        sessionId = arguments[0];
    }
    if (!uuid) {
        throw "missing identifier of type 'uuid'";
    }
    const backupAvailable = await hook["api/route/backup/list"](
        apiData,
        sessionId
    );
    if (!backupAvailable?.includes(uuid)) {
        throw `access to backup with uuid ${uuid} denied`;
    }
    const backupData = core.cache.core.getResourceByKey<Backup>(
        "backup",
        "uuid",
        uuid,
        true
    );
    if (apiData) {
        // backup is a system resource, not a page-linked shared resource, but the
        // filter only strips generic internal keys so it applies safely here too
        filterInternalProperty(apiData, backupData as unknown as SharedTemplate);
    }
    return backupData;
}
