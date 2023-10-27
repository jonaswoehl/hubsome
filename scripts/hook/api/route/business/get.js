import * as core from "../../../../core/index.js";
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
            reference_number
        } = query;
        if (!uuid && !reference_number) {
            throw "missing identifier of type 'uuid'"
        }
        const businessData = core.cache.core.getResourceByKey("business", "uuid", uuid, true);
        const t1 = performance.now();
        if (apiData) {
            filterInternalProperty(apiData, businessData);
        }
        console.log(`[routes/api][filterInternalProperty] done after ${performance.now() - t1} ms`)
        return businessData
    } catch(error) {
        throw error
    }
}