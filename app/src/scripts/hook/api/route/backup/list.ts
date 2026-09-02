import type {
    API,
    Backup,
    ResourceUUID,
    SessionId
} from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import { filterByQuery } from "@src/scripts/shared/filter.js";

export default async function (
    apiData: API | null,
    sessionId: SessionId
): Promise<ResourceUUID[] | null> {
    if (arguments.length === 2) {
        apiData = null;
        sessionId = arguments[0];
    }
    const backupAll = core.cache.core.get<Backup>("backup");
    if (!backupAll) {
        return null;
    }
    if (!apiData?.config.resource.backup?.filter?.query) {
        return backupAll.map(function (item) {
            return item.uuid;
        });
    }
    const filtered = filterByQuery<Backup>(
        backupAll,
        apiData.config.resource.backup.filter.query
    );
    return filtered
        ? filtered.map(function (item) {
              return item.uuid;
          })
        : null;
}
