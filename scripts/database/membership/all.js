import connection from "../setup/connection.js";

/**
 * 
 * @returns {Promise<import("@hubsome/types").Membership[] | null>}
 */
function get() {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM membership ORDER BY name ASC"
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve(results.length > 0 ? results : null)
            }
        })
    })
}

export { get };
