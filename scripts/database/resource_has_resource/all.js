import connection from "../setup/connection.js";

/**
 * 
 * @returns {Promise<import("@hubsome/types").ResourceHasResource[] | null>}
 */
function get() {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM resource_has_resource"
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
 * @param {import("@hubsome/types").ResourceIdentifier} sourceResource 
 * @param {import("@hubsome/types").ResourceUUID} sourceResourceUuid 
 * @returns {Promise<import("@hubsome/types").ResourceHasResource[] | null>}
 */
function getBySourceResource(sourceResource, sourceResourceUuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM resource_has_resource WHERE source_resource=? AND source_resource_uuid=?",
            values: [sourceResource, sourceResourceUuid]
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
 * @param {import("@hubsome/types").ResourceIdentifier} sourceResource 
 * @param {import("@hubsome/types").ResourceUUID} sourceResourceUuid 
 * @param {string} code 
 * @param {boolean} [fullDataset] if `true`, object representations of the full inserts are returned, else only the target resource uuid; defaults to `false`
 * @returns {Promise<import("@hubsome/types").ResourceUUID[] | object[] | null>}
 */
function getBySourceResourceAndCode(sourceResource, sourceResourceUuid, code, fullDataset) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM resource_has_resource WHERE source_resource=? AND source_resource_uuid=? AND code=?",
            values: [sourceResource, sourceResourceUuid, code]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                for (const item of results) {
                    if (!item.config) {
                        continue
                    }
                    item.config = JSON.parse(item.config)
                }
                resolve(results.length > 0 ? (fullDataset ? results : results.map(function(item) {
                    return item.target_resource_uuid
                })) : null)
            }
        })
    })
}

/**
 * 
 * @param {import("@hubsome/types").ResourceIdentifier} targetResource 
 * @param {import("@hubsome/types").ResourceUUID} targetResourceUuid 
 * @returns {Promise<import("@hubsome/types").ResourceHasResource[] | null>}
 */
function getByTargetResource(targetResource, targetResourceUuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM resource_has_resource WHERE target_resource=? AND target_resource_uuid=?",
            values: [targetResource, targetResourceUuid]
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
 * @param {import("@hubsome/types").ResourceIdentifier} sourceResource 
 * @param {import("@hubsome/types").ResourceUUID} sourceResourceUuid 
 * @param {string} code 
 * @param {{target_resource_uuid:import("@hubsome/types").ResourceUUID,target_resource:import("@hubsome/types").ResourceIdentifier,config:object|null}[]} dataArray 
 * @returns {Promise<void>}
 */
function update(sourceResource, sourceResourceUuid, code, dataArray) {
    return new Promise(async function (resolve, reject) {
        await clearBySourceResourceAndUuidAndCode(sourceResource, sourceResourceUuid, code);
        if (!dataArray || dataArray.length === 0) {
            return resolve()
        }
        const insertArray = [];
        for (const item of dataArray) {
            const {
                target_resource_uuid,
                target_resource,
                config = null
            } = item;
            insertArray.push([code, sourceResourceUuid, sourceResource, target_resource_uuid, target_resource, config ? JSON.stringify(config) : null])
        }
        connection.query({
            sql: "INSERT INTO resource_has_resource (code, source_resource_uuid, source_resource, target_resource_uuid, target_resource, config) VALUES ?",
            values: [insertArray]
        }, function (error, results, fields) {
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
 * @param {import("@hubsome/types").ResourceIdentifier} sourceResource 
 * @param {*} sourceResourceData 
 * @param {{resource:import("@hubsome/types").ResourceIdentifier,code:string}[]} extendableResources 
 * @param {object} [options] 
 * @param {string} [options.selector]
 * @returns {Promise<void>}
 */
async function updateExtendableResources(sourceResource, sourceResourceData, extendableResources, options) {
    for (const { resource, code } of extendableResources) {
        await update(sourceResource, sourceResourceData.uuid, code, sourceResourceData[code]?.map(function(item) {
            return {
                target_resource_uuid: options?.selector ? item[options.selector] : item,
                target_resource: resource
            }
        }) ?? null)
    }
}

/**
 * 
 * @param {import("@hubsome/types").ResourceIdentifier} sourceResource 
 * @param {import("@hubsome/types").ResourceUUID} sourceResourceUuid 
 * @param {string} code 
 * @returns {Promise<void>}
 */
function clearBySourceResourceAndUuidAndCode(sourceResource, sourceResourceUuid, code) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "DELETE FROM resource_has_resource WHERE source_resource=? AND source_resource_uuid=? AND code=?",
            values: [sourceResource, sourceResourceUuid, code]
        }, function (error, results, fields) {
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
 * @param {import("@hubsome/types").ResourceIdentifier} sourceResource 
 * @param {import("@hubsome/types").ResourceUUID} sourceResourceUuid 
 * @returns {Promise<void>}
 */
function clearBySourceResourceAndUuid(sourceResource, sourceResourceUuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "DELETE FROM resource_has_resource WHERE source_resource=? AND source_resource_uuid=?",
            values: [sourceResource, sourceResourceUuid]
        }, function (error, results, fields) {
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
 * @param {import("@hubsome/types").ResourceIdentifier} targetResource 
 * @param {import("@hubsome/types").ResourceUUID} targetResourceUuid 
 * @returns {Promise<void>}
 */
function clearByTargetResourceAndUuid(targetResource, targetResourceUuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "DELETE FROM resource_has_resource WHERE target_resource=? AND target_resource_uuid=?",
            values: [targetResource, targetResourceUuid]
        }, function (error, results, fields) {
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
 * @param {import("@hubsome/types").ResourceIdentifier} resource 
 * @param {import("@hubsome/types").ResourceUUID} resourceUuid
 * @returns {Promise<void>} 
 */
function removeResource(resource, resourceUuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "DELETE FROM resource_has_resource WHERE (source_resource=? AND source_resource_uuid=?) OR (target_resource=? AND target_resource_uuid=?)",
            values: [resource, resourceUuid, resource, resourceUuid]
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
    get,
    getBySourceResource,
    getBySourceResourceAndCode,
    getByTargetResource,
    update,
    updateExtendableResources,
    clearBySourceResourceAndUuid,
    clearBySourceResourceAndUuidAndCode,
    clearByTargetResourceAndUuid,
    removeResource
}