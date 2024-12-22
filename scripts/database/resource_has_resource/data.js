import connection from "../setup/connection.js";

/**
 * 
 * @param {import("@hubsome/types").ResourceUUID} sourceResourceUuid 
 * @param {import("@hubsome/types").ResourceIdentifier} sourceResource 
 * @param {import("@hubsome/types").ResourceUUID} targetResourceUuid 
 * @param {import("@hubsome/types").ResourceIdentifier} targetResource 
 * @param {string} code 
 * @param {object | null} config 
 * @returns {Promise<void>}
 */
function add(sourceResourceUuid, sourceResource, targetResourceUuid, targetResource, code, config) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "INSERT INTO resource_has_resource (code, source_resource_uuid, source_resource, target_resource_uuid, target_resource, config) VALUES (?, ?, ?, ?, ?, ?)",
            values: [code, sourceResourceUuid, sourceResource, targetResourceUuid, targetResource, JSON.stringify(config)]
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
 * @param {import("@hubsome/types").ResourceUUID} sourceResourceUuid 
 * @param {import("@hubsome/types").ResourceIdentifier} sourceResource 
 * @param {import("@hubsome/types").ResourceUUID} targetResourceUuid 
 * @param {import("@hubsome/types").ResourceIdentifier} targetResource 
 * @param {string} code 
 * @param {number} [limit] 
 * @returns {Promise<void>}
 */
function remove(sourceResourceUuid, sourceResource, targetResourceUuid, targetResource, code, limit) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "DELETE FROM resource_has_resource WHERE source_resource_uuid=? AND source_resource=? AND target_resource_uuid=? AND target_resource=? AND code=?" + limit ? `LIMIT ${limit}` : "",
            values: [sourceResourceUuid, sourceResource, targetResourceUuid, targetResource, code, limit]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

export {
    add,
    remove
}