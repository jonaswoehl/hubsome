import * as core from "../../../../core/index.js";
import {
    filterInternalProperty,
    extendExtensionData
} from "../../../../../routes/api/shared.js";

/**
 *
 * @param {import("@hubsome/types").API} apiData
 * @param {import("@hubsome/types").SessionId} sessionId
 * @param {object} query
 * @returns {Promise<import("@hubsome/types").Business | null>}
 */
export default async function (apiData, sessionId, query) {
    try {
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
        const businessData = core.cache.core.getResourceByKey(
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
        const t1 = performance.now();
        if (apiData) {
            filterInternalProperty(apiData, businessData);
        }
        return businessData;
    } catch (error) {
        throw error;
    }
}
