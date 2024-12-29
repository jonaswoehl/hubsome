import connection from "../setup/connection.js";

/**
 * 
 * @returns {Promise<import("@hubsome/types").Cookie[] | null>}
 */
function get() {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "SELECT * FROM cookie"
        }, function(error, results, fields) {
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
 * @returns {Promise<import("@hubsome/types").Cookie[] | null>}
 */
function getByType(type) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "SELECT * FROM cookie WHERE type=?",
            values: [type]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve(results.length > 0 ? results : null)
            }
        })
    })
}

export {get, getByType}