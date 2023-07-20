import * as core from "../../../../core/index.js";
import * as locale from "../../../../locale/index.js";
import { filterInternalProperty } from "../../../../../routes/api/shared.js";

export default async function (apiData, sessionId, query) {
    try {
        if (arguments.length === 2) {
            apiData = null;
            sessionId = arguments[0];
            query = arguments[1];
        }
        const { 
            uuid,
            locale: localeRequest
        } = query;
        if (!uuid) {
            throw "missing identifier of type 'reference_number'"
        }
        const advisorData = core.cache.core.getResourceByKey("advisor", "uuid", uuid, true);
        if (localeRequest) {
            await locale.localize.resource(advisorData, "advisor", localeRequest)
        }
        const t1 = performance.now();
        if (apiData) {
            filterInternalProperty(apiData, advisorData);
        }
        console.log(`[routes/api][filterInternalProperty] done after ${performance.now() - t1} ms`)
        return advisorData
    } catch(error) {
        throw error
    }
}