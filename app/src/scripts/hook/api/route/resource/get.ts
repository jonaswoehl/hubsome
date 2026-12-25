import type { API, ResourceIdentifier, ResourceUUID, SharedTemplateRaw } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import hook from "@src/scripts/hook/index.js";
import { assertResourceListed } from "@src/scripts/api/guard.js";
import { StatusError } from "@src/scripts/shared/status.js";

export default async function (
    apiData: API | null,
    resourceCode: ResourceIdentifier,
    uuid: ResourceUUID
): Promise<SharedTemplateRaw | null> {
    if (!uuid) {
        throw new StatusError(400, "identifier_missing", "missing identifier of type 'uuid'");
    }
    await assertResourceListed(apiData, resourceCode, uuid);
    const data = core.cache.core.getResourceByKey<SharedTemplateRaw>(
        resourceCode,
        "uuid",
        uuid,
        true
    );
    return apiData
        ? hook["utility/filter-internal-property"](data, apiData, { resource: resourceCode })
        : data;
}
