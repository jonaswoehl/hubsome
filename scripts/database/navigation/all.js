import connection from "../setup/connection.js";

/**
 * 
 * @returns {Promise<import("@hubsome/types").Navigation[] | null>}
 */
function get() {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM navigation"
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve(results.length > 0 ? results : null)
            }
        })
    })
}

/**
 * 
 * @param {import("@hubsome/types").Navigation["type"]} type 
 * @returns {Promise<import("@hubsome/types").Navigation[] | null>}
 */
function getByType(type) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM navigation WHERE type=?",
            values: [type]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                if (results.length > 0) {
                    resolve(results)
                } else {
                    resolve(null)
                }
            }
        })
    })
}

export { get, getByType };