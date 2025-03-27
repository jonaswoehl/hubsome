import * as core from "../../../../core/index.js";
import * as locale from "../../../../locale/index.js";
import {
    filterInternalProperty,
    extendExtensionData
} from "../../../../../routes/api/shared.js";

export default async function (apiData, sessionId, query) {
    try {
        if (arguments.length === 2) {
            apiData = null;
            sessionId = arguments[0];
            query = arguments[1];
        }
        const { uuid, locale: localeRequest } = query;
        if (!uuid) {
            throw "missing identifier of type 'uuid'";
        }
        const advisorData = core.cache.core.getResourceByKey(
            "advisor",
            "uuid",
            uuid,
            true
        );
        await extendExtensionData(
            advisorData,
            "advisor",
            query,
            apiData ? apiData.uuid : sessionId,
            apiData ? "api" : "frontend"
        );
        const t1 = performance.now();
        if (apiData) {
            filterInternalProperty(apiData, advisorData);
        }
        return advisorData;
    } catch (error) {
        throw error;
    }
}
