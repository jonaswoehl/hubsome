import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";

/**
 * 
 * @param {import("@hubsome/types").ResourceUUID} cartUuid 
 * @returns {Promise<import("@hubsome/types").Cart>}
 */
function get(cartUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "SELECT * FROM cart WHERE uuid=?",
            values: [cartUuid]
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

/**
 * 
 * @param {import("@hubsome/types").ResourceIdentifier} resource
 * @param {import("@hubsome/types").ResourceUUID} resourceUuid
 * @param {string} identifier 
 * @returns {Promise<import("@hubsome/types").Cart>}
 */
function getByResource(resource, resourceUuid, identifier) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "SELECT * FROM cart WHERE resource=? AND resource_uuid=? AND identifier=?",
            values: [resource, resourceUuid, identifier ?? null]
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

/**
 * 
 * @param {import("@hubsome/types").Cart} cartData 
 * @returns {Promise<void>}
 */
function create(cartData) {
    return new Promise(function(resolve, reject) {
        const {
            uuid = shared.uuid.create(),
            identifier = null,
            resource,
            resource_uuid
        } = cartData;
        connection.query({
            sql: "INSERT INTO cart (uuid, identifier, resource_uuid, resource) VALUES (?, ?, ?, ?)",
            values: [uuid, identifier, resource_uuid, resource]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

/**
 * 
 * @param {import("@hubsome/types").ResourceUUID} uuid 
 * @returns {Promise<void>}
 */
function updateTimestamp(uuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "UPDATE cart SET updated_at=NOW() WHERE uuid=?",
            values: [uuid]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve(results)
            }
        })
    })
}

/**
 * 
 * @param {import("@hubsome/types").ResourceUUID} cartUuid 
 * @returns {Promise<void>}
 */
function remove(cartUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "DELETE FROM cart WHERE uuid=?",
            values: [cartUuid]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

export {
    create, 
    get, 
    getByResource, 
    updateTimestamp, 
    remove
}