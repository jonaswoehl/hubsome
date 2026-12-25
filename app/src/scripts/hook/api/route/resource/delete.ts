import type { API, ResourceIdentifier, ResourceUUID } from "@src/types/index.js";

import hook from "@src/scripts/hook/index.js";
import { assertApiResourceAccess, assertResourceListed } from "@src/scripts/api/guard.js";
import { StatusError } from "@src/scripts/shared/status.js";

export default async function (
    apiData: API | null,
    resourceCode: ResourceIdentifier,
    uuid: ResourceUUID
): Promise<void> {
    if (!uuid) {
        throw new StatusError(400, "identifier_missing", "missing identifier of type 'uuid'");
    }
    if (apiData) {
        assertApiResourceAccess(apiData, resourceCode, "delete");
    }
    await assertResourceListed(apiData, resourceCode, uuid);
    await hook["shared/delete"](uuid, resourceCode);
}
