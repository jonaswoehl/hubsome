// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";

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

function getByResource(resource, resourceUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "SELECT * FROM cart WHERE resource=? AND resource_uuid=?",
            values: [resource, resourceUuid]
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

export {create, get, getByResource, updateTimestamp, remove};