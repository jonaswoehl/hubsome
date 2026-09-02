import type { API, ResourceUUID, SessionId } from "@src/types/index.js";

import hook from "@src/scripts/hook/index.js";

export default async function (
    apiData: API | null,
    sessionId: SessionId,
    uuid: ResourceUUID
): Promise<void> {
    if (arguments.length === 2) {
        apiData = null;
        sessionId = arguments[0];
        uuid = arguments[1];
    }
    if (!uuid) {
        throw "missing identifier of type 'uuid'";
    }
    if (apiData && !apiData.config.resource.backup?.permission.delete) {
        throw "permission for action 'delete' on resource 'backup' not found";
    }
    const backupAvailable = await hook["api/route/backup/list"](
        apiData,
        sessionId
    );
    if (!backupAvailable?.includes(uuid)) {
        throw `access to backup with uuid ${uuid} denied`;
    }
    await hook["backup/delete"](uuid);
}
