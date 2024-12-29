import connection from "../setup/connection.js";

/**
 * 
 * @returns {Promise<import("@hubsome/types").Backup[] | null>}
 */
function get() {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM backup"
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve(results.length > 0 ? results : null)
            }
        })
    })
}

export {
    get
}