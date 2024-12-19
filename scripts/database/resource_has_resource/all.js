import connection from "../setup/connection.js";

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
 * @param {string} sourceResource 
 * @param {string} sourceResourceUuid 
 * @param {string} code 
 * @param {boolean} [fullDataset]
 * @returns either null or an array of uuids of the requested resource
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
 * @param {*} sourceResource 
 * @param {*} sourceResourceUuid 
 * @param {*} code 
 * @param {*} dataArray 
 * @returns 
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

async function updateExtendableResources(sourceResource, sourceResourceData, extendableResources, options) {
    for (const { resource, code } of extendableResources) {
        await update(sourceResource, sourceResourceData.uuid, code, sourceResourceData[code]?.map(function(item) {
            return {
                target_resource_uuid: options?.selector ? item[options.selector] : item,
                target_resource: resource
            }
        }) ?? null)
    }
    return true
}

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