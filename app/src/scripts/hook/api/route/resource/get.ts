import type { API, ResourceIdentifier, ResourceUUID, SessionId, SharedTemplate, SharedTemplateRaw } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import { filterInternalProperty } from "@src/routes/api/shared.js";
import hook from "@src/scripts/hook/index.js";

export default async function (
    apiData: API | null,
    sessionId: SessionId,
    resourceCode: ResourceIdentifier,
    uuid: ResourceUUID
): Promise<SharedTemplateRaw | null> {
    if (!uuid) {
        throw "missing identifier of type 'uuid'";
    }
    const available = await hook["api/route/resource/list"](
        apiData,
        sessionId,
        resourceCode
    );
    if (!available?.includes(uuid)) {
        throw `access to resource with uuid ${uuid} denied`;
    }
    const data = core.cache.core.getResourceByKey<SharedTemplateRaw>(
        resourceCode,
        "uuid",
        uuid,
        true
    );
    if (apiData) {
        filterInternalProperty(apiData, data as unknown as SharedTemplate);
    }
    return data;
}
