import type { APIProcessResultSuccess } from "@src/types/index.js";
import { getExecutionTime } from "../../../../routes/api/shared.js";

export default function (
    data: any,
    query: Record<string, any> | null,
    executionStartTimestamp: number
): APIProcessResultSuccess {
    try {
        return {
            status: "success",
            time: getExecutionTime(executionStartTimestamp),
            data: processData(data, query)
        };
    } catch (error) {
        throw {
            status: "error",
            time: getExecutionTime(executionStartTimestamp),
            error: error
        };
    }
}

/**
 * processes the result of an API call and applies global methods if requested
 */
export function processData(data: any, query?: Record<string, any> | null) {
    const filterIdentifier = "@filter";
    if (query?.[filterIdentifier]) {
        data = filterData(data, query[filterIdentifier]);
    }
    return data;
}

/**
 * only keeps the keys provided in the filterQuery and separated by comma
 */
function filterData<T>(data: any, filterQuery: string): T | any {
    if (typeof data !== "object") {
        return data;
    }
    const clone = { ...data };
    const keysToKeep = filterQuery.split(",");
    for (const key in clone) {
        if (keysToKeep.includes(key)) {
            continue;
        }
        delete clone[key];
    }
    return clone;
}
