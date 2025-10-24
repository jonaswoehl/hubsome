import type {
    API,
    Business,
    ResourceUUID,
    SessionId
} from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import { filterByQuery } from "@src/scripts/shared/filter.js";

export default async function (
    apiData: API | null,
    sessionId: SessionId,
    query: Record<string, any>
): Promise<ResourceUUID[] | null> {
    if (arguments.length === 2) {
        apiData = null;
        sessionId = arguments[0];
        query = arguments[1];
    }
    const businessValid: Set<Business["uuid"]> = new Set();
    const sessionCache = core.cache.session.get(
        sessionId,
        apiData ? "api" : "frontend"
    );
    if (!sessionCache?.business) {
        return null;
    }
    const { business } = sessionCache;
    for (const item of business as Business[]) {
        businessValid.add(item.uuid);
    }
    if (apiData?.config.resource.business?.filter?.query) {
        const filtered = filterByQuery<Business>(
            businessValid.size > 0 ? [...businessValid] : business,
            apiData.config.resource.business.filter.query
        );
        businessValid.clear();
        if (filtered) {
            for (const item of filtered) {
                businessValid.add(item.uuid);
            }
        }
    }
    return businessValid.size > 0 ? [...businessValid] : null;
}
