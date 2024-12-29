import connection from "../setup/connection.js";

/**
 * 
 * @returns {Promise<import("@hubsome/types").Token[] | null>}
 */
function get() {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM token"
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
 * @returns {Promise<void>}
 */
function clearExpired() {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "DELETE FROM token WHERE NOW() >= expires_at"
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

export { get, clearExpired };