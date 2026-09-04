import type { API, ResourceIdentifier, ResourceUUID, SessionId } from "@src/types/index.js";

import hook from "@src/scripts/hook/index.js";

export default async function (
    apiData: API | null,
    sessionId: SessionId,
    resourceCode: ResourceIdentifier,
    uuid: ResourceUUID
): Promise<void> {
    if (!uuid) {
        throw "missing identifier of type 'uuid'";
    }
    if (apiData && !apiData.config.resource[resourceCode]?.permission.delete) {
        throw `permission for action 'delete' on resource '${resourceCode}' not found`;
    }
    const available = await hook["api/route/resource/list"](
        apiData,
        sessionId,
        resourceCode
    );
    if (!available?.includes(uuid)) {
        throw `access to resource with uuid ${uuid} denied`;
    }
    await hook["shared/delete"](uuid, resourceCode);
}
