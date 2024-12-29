import connection from "../setup/connection.js";

/**
 * 
 * @param {import("@hubsome/types").ResourceIdentifier} [resourceCode] 
 * @returns {Promise<(import("@hubsome/types").Member | import("@hubsome/types").MemberTemplate)[] | null>}
 */
function get(resourceCode) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM ??",
            values: [resourceCode ?? "member"]
        }, async function (error, results, fields) {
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
 * @returns {Promise<(import("@hubsome/types").Member | import("@hubsome/types").MemberTemplate)[] | null>}
 */
function getActive() {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM member WHERE active=?",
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

/**
 * 
 * @param {import("@hubsome/types").ResourceUUID} businessUuid 
 * @returns {Promise<(import("@hubsome/types").Member | import("@hubsome/types").MemberTemplate)[] | null>}
 */
function getByBusiness(businessUuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM member WHERE business_uuid=?",
            values: [businessUuid]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve(results.length > 0 ? results : null)
            }
        })
    })
}

export { get, getActive, getByBusiness };