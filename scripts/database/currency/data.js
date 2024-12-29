import connection from "../setup/connection.js";

/**
 * 
 * @param {import("@hubsome/types").ResourceUUID} currencyUuid 
 * @returns {Promise<import("@hubsome/types").Currency>}
 */
function get(currencyUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "SELECT * FROM currency WHERE uuid=?",
            values: [currencyUuid]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                if (results.length > 0) {
                    resolve(results[0])
                } else {
                    resolve(null)
                }
            }
        })
    })
}

export {get};