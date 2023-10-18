import connection from "../setup/connection.js";


function get(scriptUuid, resource) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM script_has_resource WHERE script_uuid=? AND resource=?",
            values: [scriptUuid, resource]
        }, function (error, results) {
            if (error) {
                reject(error)
            } else {
                if (results.length > 0) {
                    resolve(results.map(function(item) {
                        return item.resource_uuid
                    }))
                } else {
                    resolve(null)
                }
            }
        })
    })
}

function getByResource(resourceUuid, resource) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM script_has_resource WHERE resource_uuid=? AND resource=?",
            values: [resourceUuid, resource]
        }, function (error, results) {
            if (error) {
                reject(error)
            } else {
                if (results.length > 0) {
                    resolve(results.map(function(item) {
                        return item.script_uuid
                    }))
                } else {
                    resolve(null)
                }
            }
        })
    })
}

function clear(scriptUuid, resource) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "DELETE FROM script_has_resource WHERE script_uuid=? AND resource=?",
            values: [scriptUuid, resource]
        }, function (error) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function update(scriptUuid, resource, resourceArray) {
    return new Promise(async function (resolve, reject) {
        await clear(scriptUuid, resource);
        if (!resourceArray) {
            return resolve()
        }
        if (!Array.isArray(resourceArray)) {
            return reject("no array")
        }
        if (resourceArray.length === 0) {
            return resolve()
        }
        const insertArray = resourceArray.map(function (item) {
            return [scriptUuid, item, resource]
        });
        connection.query({
            sql: "INSERT INTO script_has_resource (script_uuid, resource_uuid, resource) VALUES ?",
            values: [insertArray]
        }, function (error) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function add(scriptUuid, resource, resourceUuid, resourceData) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "INSERT INTO script_has_resource (script_uuid, resource_uuid, resource, resource_data) VALUES (?, ?, ?, ?)",
            values: [scriptUuid, resourceUuid, resource, JSON.stringify(resourceData)]
        }, async function(error, results, fields) {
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
    getByResource,
    clear,
    update,
    add
}