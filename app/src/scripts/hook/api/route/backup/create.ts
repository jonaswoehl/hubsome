import type { API, Backup, SessionId } from "@src/types/index.js";

import hook from "@src/scripts/hook/index.js";
import { StatusError } from "@src/scripts/shared/status.js";

export default async function (
    apiData: API | null,
    sessionId: SessionId,
    body: Record<string, any> | null
): Promise<Backup> {
    if (arguments.length === 2) {
        apiData = null;
        sessionId = arguments[0];
        body = arguments[1];
    }
    if (apiData && !apiData.config.resource.backup?.permission.create) {
        throw new StatusError(403, "permission_missing", "permission for action 'create' on resource 'backup' not found");
    }
    return await hook["backup/create"]({
        name: body?.name,
        created_by: apiData ? apiData.uuid : sessionId,
        file_uuid: ""
    });
}
