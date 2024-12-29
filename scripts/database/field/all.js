import connection from "../setup/connection.js";

/**
 * 
 * @returns {Promise<import("@hubsome/types").Field[] | null>}
 */
function get() {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM field"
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
 * @param {import("@hubsome/types").ResourceIdentifier} resource
 * @returns {Promise<import("@hubsome/types").Field[] | null>}
 */
function getByResource(resource) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM field WHERE resource=?",
            values: [resource]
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

export { get, getByResource }