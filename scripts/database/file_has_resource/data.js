import connection from "../setup/connection.js";

function get(fileUuid, resource) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM file_has_resource WHERE file_uuid=? AND resource=?",
            values: [fileUuid, resource]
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
            sql: "SELECT * FROM file_has_resource WHERE resource_uuid=? AND resource=?",
            values: [resourceUuid, resource]
        }, function (error, results) {
            if (error) {
                reject(error)
            } else {
                if (results.length > 0) {
                    resolve(results.map(function(item) {
                        return item.file_uuid
                    }))
                } else {
                    resolve(null)
                }
            }
        })
    })
}

function clear(fileUuid, resource) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "DELETE FROM file_has_resource WHERE file_uuid=? AND resource=?",
            values: [fileUuid, resource]
        }, function (error) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function getFile(fileUuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM file_has_resource WHERE file_uuid=?",
            values: [fileUuid]
        }, function (error, results) {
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

function update(fileUuid, resource, resourceArray) {
    return new Promise(async function (resolve, reject) {
        await clear(fileUuid, resource);
        if (!resourceArray) {
            resolve()
        }
        if (!Array.isArray(resourceArray)) {
            reject("no array")
        }
        if (resourceArray.length === 0) {
            resolve()
        }
        const insertArray = resourceArray.map(function (item) {
            return [fileUuid, item, resource]
        });
        connection.query({
            sql: "INSERT INTO file_has_resource (file_uuid, resource_uuid, resource) VALUES ?",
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

export {
    get,
    getByResource,
    clear,
    getFile,
    update
};