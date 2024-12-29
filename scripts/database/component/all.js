import connection from "../setup/connection.js";

/**
 * 
 * @returns {Promise<import("@hubsome/types").Component[] | null>}
 */
function get() {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM component"
        }, function (error, results, fields) {
            resolve(results.length > 0 ? results : null)
        })
    })
}

export { get };