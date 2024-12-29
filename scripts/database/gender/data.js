import connection from "../setup/connection.js";

/**
 * 
 * @param {import("@hubsome/types").ResourceUUID} genderUuid 
 * @returns {Promise<import("@hubsome/types").Gender>}
 */
function get(genderUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "SELECT * FROM gender WHERE uuid=?",
            values: [genderUuid]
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