import type { API, Backup, ResourceUUID, SessionId } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import hook from "@src/scripts/hook/index.js";
import { StatusError } from "@src/scripts/shared/status.js";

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
        throw new StatusError(400, "uuid_missing", "missing identifier of type 'uuid'");
    }
    const backupAvailable = await hook["api/route/backup/list"](
        apiData,
        sessionId
    );
    if (!backupAvailable?.includes(uuid)) {
        throw new StatusError(404, "not_found", `backup ${uuid} not found`);
    }
    const backupData = core.cache.core.getResourceByKey<Backup>(
        "backup",
        "uuid",
        uuid,
        true
    );
    // backup is a system resource, not a page-linked shared resource, but the
    // filter only strips generic internal keys so it applies safely here too
    return apiData
        ? hook["utility/filter-internal-property"](backupData, apiData, { resource: "backup" })
        : backupData;
}
