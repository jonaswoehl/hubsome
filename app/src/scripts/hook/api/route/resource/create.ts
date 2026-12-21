import type { API, ResourceIdentifier, SessionId, SharedTemplate, SharedTemplateInsert } from "@src/types/index.js";

import hook from "@src/scripts/hook/index.js";
import { assertApiResourceAccess } from "@src/scripts/api/guard.js";

export default async function (
    apiData: API | null,
    sessionId: SessionId,
    resourceCode: ResourceIdentifier,
    body: Record<string, any>
): Promise<SharedTemplate> {
    if (apiData) {
        assertApiResourceAccess(apiData, resourceCode, "create");
    }
    return await hook["shared/create"](
        {
            ...body,
            created_by: apiData ? apiData.uuid : sessionId
        } as SharedTemplateInsert,
        resourceCode
    );
}
