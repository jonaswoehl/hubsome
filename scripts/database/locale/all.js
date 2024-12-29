import connection from "../setup/connection.js";

/**
 * 
 * @returns {Promise<import("@hubsome/types").Locale[] | null>}
 */
function get() {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM locale"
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
 * @param {import("@hubsome/types").ResourceUUID} resourceUuid 
 * @param {import("@hubsome/types").ResourceIdentifier} resource 
 * @returns {Promise<import("@hubsome/types").Locale[] | null>}
 */
function getByResource(resourceUuid, resource) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM locale WHERE resource=? AND resource_uuid=?",
            values: [resource, resourceUuid]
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