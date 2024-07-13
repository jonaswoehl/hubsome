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

function getBySourceResourceAndCode(sourceResource, sourceResourceUuid, code) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM resource_has_resource WHERE source_resource=? AND source_resource_uuid=? AND code=?",
            values: [sourceResource, sourceResourceUuid, code]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve(results.length > 0 ? results : null)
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

function update(sourceResource, sourceResourceUuid, code, dataArray) {
    return new Promise(async function (resolve, reject) {
        await clearBySourceResourceAndUuid(sourceResource, sourceResourceUuid);
        if (!dataArray) {
            return resolve()
        }
        const insertArray = [];
        for (const item of dataArray) {
            const {
                target_resource_uuid,
                target_resource
            } = item;
            insertArray.push([code, sourceResourceUuid, sourceResource, target_resource_uuid, target_resource])
        }
        connection.query({
            sql: "INSERT INTO resource_has_resource (code, source_resource_uuid, source_resource, target_resource_uuid, target_resource) VALUES ?",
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

export { 
    get,
    getBySourceResource,
    getBySourceResourceAndCode,
    getByTargetResource,
    update,
    clearBySourceResourceAndUuid
}