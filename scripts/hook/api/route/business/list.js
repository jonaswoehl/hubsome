import * as core from "../../../../core/index.js";
import { filterByQuery } from "../../../../shared/filter.js";

/**
 *
 * @param {import("@hubsome/types").API} apiData
 * @param {import("@hubsome/types").SessionId} sessionId
 * @param {object} query
 * @returns {Promise<import("@hubsome/types").ResourceUUID[]>}
 */
export default async function (apiData, sessionId, query) {
    try {
        if (arguments.length === 2) {
            apiData = null;
            sessionId = arguments[0];
            query = arguments[1];
        }
        const businessValid = new Set();
        const { business } = core.cache.session.get(
            sessionId,
            apiData ? "api" : "frontend"
        );
        if (!business) {
            return null;
        }
        for (const item of business) {
            businessValid.add(item);
        }
        if (apiData.config.resource.business.filter?.query) {
            const filtered = filterByQuery(
                businessValid.size > 0 ? [...businessValid] : business,
                apiData.config.resource.business.filter.query
            );
            businessValid.clear();
            if (filtered) {
                for (const item of filtered) {
                    businessValid.add(item);
                }
            }
        }
        return businessValid.size > 0
            ? [...businessValid].map(function (item) {
                  return item.uuid;
              })
            : null;
    } catch (error) {
        throw error;
    }
}
