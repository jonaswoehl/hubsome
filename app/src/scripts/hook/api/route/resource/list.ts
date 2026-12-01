import type { API, ResourceIdentifier, ResourceUUID, SessionId, SharedTemplateRaw } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import { filterByQuery } from "@src/scripts/shared/filter.js";
import { isPublished } from "@src/scripts/shared/visibility.js";
import { isApiUnpublishedReachable } from "@src/scripts/api/guard.js";

export default async function (
    apiData: API | null,
    sessionId: SessionId,
    resourceCode: ResourceIdentifier
): Promise<ResourceUUID[] | null> {
    const dataCached = core.cache.core.get<SharedTemplateRaw>(resourceCode);
    if (!dataCached) {
        return null;
    }
    // a key limited to what is published - see `access.unpublished` of its config
    const dataAll = apiData && !isApiUnpublishedReachable(apiData)
        ? dataCached.filter(item => isPublished(resourceCode, item as unknown as Record<string, unknown>))
        : dataCached;
    // an api key can additionally be scoped to specific entities of a resource via
    // the entity-scoping multi-select; no selection means unrestricted, as with built-ins
    const entityScope: { uuid: ResourceUUID }[] | null | undefined =
        apiData?.[resourceCode];
    const dataScoped =
        entityScope && entityScope.length > 0
            ? dataAll.filter(function (item) {
                  return entityScope.some(function (scopedItem) {
                      return scopedItem.uuid === item.uuid;
                  });
              })
            : dataAll;
    if (!apiData?.config.resource[resourceCode]?.filter?.query) {
        return dataScoped.map(function (item) {
            return item.uuid;
        });
    }
    const filtered = filterByQuery<SharedTemplateRaw>(
        dataScoped,
        apiData.config.resource[resourceCode].filter.query
    );
    return filtered
        ? filtered.map(function (item) {
              return item.uuid;
          })
        : null;
}
