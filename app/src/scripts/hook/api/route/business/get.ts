import type { API, Business, SessionId } from "@types";

import core from "@src/scripts/core/index.js";
import {
    filterInternalProperty,
    extendExtensionData
} from "@src/routes/api/shared.js";

export default async function (
    apiData: API | null,
    sessionId: SessionId,
    query: Record<string, any>
): Promise<Business | null> {
    if (arguments.length === 2) {
        apiData = null;
        sessionId = arguments[0];
        query = arguments[1];
    }
    const { uuid, reference_number } = query;
    if (!uuid && !reference_number) {
        throw "missing identifier of type 'uuid'";
    }
    const identifier = uuid ? "uuid" : "reference_number";
    const businessData = core.cache.core.getResourceByKey<Business>(
        "business",
        identifier,
        query[identifier],
        true
    );
    await extendExtensionData(
        businessData,
        "business",
        query,
        apiData ? apiData.uuid : sessionId,
        apiData ? "api" : "frontend"
    );
    if (apiData) {
        filterInternalProperty(apiData, businessData);
    }
    return businessData;
}
