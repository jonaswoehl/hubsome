import { getExecutionTime } from "../../../../routes/api/shared.js";

/**
 * 
 * @param {*} data 
 * @param {object | null} query
 * @param {Date} executionStartTimestamp
 * @returns {import("@hubsome/types").APIProcessResultSuccess}
 * @throws {import("@hubsome/types").APIProcessResultError}
 */
export default function (data, query, executionStartTimestamp) {
    try {
        return {
            status: "success",
            time: getExecutionTime(executionStartTimestamp),
            data: processData(data, query)
        }
    } catch (error) {
        throw {
            status: "error",
            time: getExecutionTime(executionStartTimestamp),
            error: error
        }
    }
}

/**
 * processes the result of an API call and applies global methods if requested
 * @param {*} data 
 * @param {object} query 
 * @returns {*}
 */
function processData(data, query) {
    const filterIdentifier = "@filter";
    if (query[filterIdentifier]) {
        data = filterData(data, query[filterIdentifier])
    }
    return data
}

/**
 * only keeps the keys provided in the filterQuery and separated by comma
 * @param {*} data 
 * @param {string} filterQuery
 * @returns {*}
 */
function filterData(data, filterQuery) {
    if (typeof data !== "object") {
        return data
    }
    const clone = { ...data };
    const keysToKeep = filterQuery.split(",");
    for (const key in clone) {
        if (keysToKeep.includes(key)) {
            continue
        }
        delete clone[key]
    }
    return clone
}

export { processData }