import type { API, ResourceIdentifier, ResourceUUID, SessionId } from "@src/types/index.js";

import hook from "@src/scripts/hook/index.js";
import { assertApiResourceAccess } from "@src/scripts/api/guard.js";
import { StatusError } from "@src/scripts/shared/status.js";

export default async function (
    apiData: API | null,
    sessionId: SessionId,
    resourceCode: ResourceIdentifier,
    uuid: ResourceUUID
): Promise<void> {
    if (!uuid) {
        throw new StatusError(400, "identifier_missing", "missing identifier of type 'uuid'");
    }
    if (apiData) {
        assertApiResourceAccess(apiData, resourceCode, "delete");
    }
    const available = await hook["api/route/resource/list"](
        apiData,
        sessionId,
        resourceCode
    );
    if (!available?.includes(uuid)) {
        throw new StatusError(404, "not_found", `${resourceCode} ${uuid} not found`);
    }
    await hook["shared/delete"](uuid, resourceCode);
}
