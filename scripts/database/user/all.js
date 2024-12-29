import connection from "../setup/connection.js";

/**
 * 
 * @returns {Promise<import("@hubsome/types").User[] | null>}
 */
function get() {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM user",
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
 * @param {import("@hubsome/types").ResourceUUID} roleUuid 
 * @returns {Promise<import("@hubsome/types").User[] | null>}
 */
function getByRole(roleUuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM user WHERE role_uuid=?",
            values: [roleUuid]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve(results.length > 0 ? results : null)
            }
        })
    })
}

export { get, getByRole };
