import type { API, CoreStatusConnection } from "@src/types/index.js";
import * as config from "../../../../../config.js";

export default function (apiData: API): CoreStatusConnection {
    return {
        authorized: true,
        updated_at: apiData.updated_at,
        permission: apiData.config.access.permission,
        rate_limit:
            apiData.rate_limit ??
            config.api.rate_limit.default_requests_per_window,
        resource: Object.keys(apiData.config.resource).filter(function (item) {
            return apiData.config.resource[item]?.active;
        })
    };
}
