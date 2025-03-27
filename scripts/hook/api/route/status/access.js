import * as config from "../../../../../config.js";

/**
 * @param {import("@hubsome/types").API} apiData
 * @returns {import("@hubsome/types").CoreStatusConnection}
 */
export default function (apiData) {
    return {
        authorized: true,
        updated_at: apiData.updated_at,
        permission: apiData.config.permission,
        rate_limit:
            apiData.rate_limit ??
            config.api.rate_limit.default_requests_per_window,
        resource: Object.keys(apiData.config.resource).filter(function (item) {
            return apiData.config.resource[item].active;
        })
    };
}
