import connection from "../setup/connection.js";

/**
 * 
 * @returns {Promise<import("@hubsome/types").Business[] | null>}
 */
function get() {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM business ORDER BY name ASC"
        }, function (error, results, fields) {
            if (error) {
                reject(error);
            } else {
                resolve(results.length > 0 ? results : null)
            }
        })
    })
}

/**
 * 
 * @returns {Promise<import("@hubsome/types").Business[] | null>}
 */
function getActive() {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM business WHERE active=?",
            values: [true]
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

/**
 * 
 * @param {import("@hubsome/types").ResourceUUID} membershipUuid 
 * @returns {Promise<import("@hubsome/types").Business[] | null>}
 */
function getByMembership(membershipUuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM business WHERE membership_uuid=?",
            values: [membershipUuid]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve(results)
            }
        })
    })
}

export { get, getActive, getByMembership };