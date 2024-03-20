import connection from "../setup/connection.js";

function create(resourceData, resourceCode) {
    return new Promise(function (resolve, reject) {
        const {
            uuid = createUuid(),
            created_by
        } = resourceData;
        connection.query({
            sql: "INSERT INTO ?? (uuid, created_by) VALUES (?, ?)",
            values: [resourceCode, uuid, created_by]
        }, async function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve();
            }
        })
    })
}

function get(resourceUuid, resourceCode) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM ?? WHERE uuid=?",
            values: [resourceCode, resourceUuid]
        }, async function (error, results, fields) {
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

function remove(resourceUuid, resourceCode) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "DELETE FROM ?? WHERE uuid=?",
            values: [resourceCode, resourceUuid]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function update(resourceData, resourceCode) {
    return new Promise(function (resolve, reject) {
        const {
            uuid,
            updated_by
        } = resourceData;
        connection.query({
            sql: "UPDATE ?? SET updated_by=? WHERE uuid=?",
            values: [resourceCode, updated_by, uuid]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function updateProperty(resource, uuid, property, value) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "UPDATE ?? SET ??=? WHERE uuid=?",
            values: [resource, property, value, uuid]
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
    remove,
    update,
    updateProperty
}