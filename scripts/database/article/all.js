import connection from "../setup/connection.js";

/**
 * 
 * @returns {Promise<import("@hubsome/types").Article[] | null>}
 */
function get() {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM article"
        }, async function (error, results, fields) {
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

/**
 * 
 * @returns {Promise<import("@hubsome/types").Article[] | null>}
 */
function getActive() {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM article WHERE active=?",
            values: [true]
        }, async function (error, results, fields) {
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

export { 
    get, 
    getActive
}