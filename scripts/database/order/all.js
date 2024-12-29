import connection from "../setup/connection.js";

/**
 * 
 * @returns {Promise<import("@hubsome/types").Order[] | null>}
 */
function get() {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM `order`"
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
 * @param {import("@hubsome/types").ResourceUUID} resourceUuid 
 * @returns {Promise<import("@hubsome/types").Order[] | null>}
 */
function getByResource(resource, resourceUuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM `order` WHERE resource=? AND resource_uuid=?",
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

export {
    get,
    getByResource
}