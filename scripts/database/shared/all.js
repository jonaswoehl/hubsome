import connection from "../setup/connection.js";

/**
 * 
 * @param {import("@hubsome/types").ResourceIdentifier} resourceCode 
 * @returns {Promise<object[] | null>}
 */
function get(resourceCode) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM ??",
            values: [resourceCode]
        }, async function (error, results, fields) {
            if (error) {
                reject(error);
            } else {
                resolve(results.length > 0 ? results : null)
            }
        })
    })
}

/**
 * 
 * @param {import("@hubsome/types").ResourceIdentifier} resourceCode 
 * @returns {Promise<object[] | null>}
 */
function clear(resourceCode) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "TRUNCATE ??",
            values: [resourceCode]
        }, async function (error, results, fields) {
            if (error) {
                reject(error);
            } else {
                resolve(results.length > 0 ? results : null)
            }
        })
    })
}

export {
    get,
    clear
}