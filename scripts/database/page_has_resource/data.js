import connection from "../setup/connection.js";


function get(pageUuid, resource) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM page_has_resource WHERE page_uuid=? AND resource=?",
            values: [pageUuid, resource]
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
            sql: "SELECT * FROM page_has_resource WHERE resource_uuid=? AND resource=?",
            values: [resourceUuid, resource]
        }, function (error, results) {
            if (error) {
                reject(error)
            } else {
                if (results.length > 0) {
                    resolve(results.map(function(item) {
                        return item.page_uuid
                    }))
                } else {
                    resolve(null)
                }
            }
        })
    })
}

function clear(pageUuid, resource) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "DELETE FROM page_has_resource WHERE page_uuid=? AND resource=?",
            values: [pageUuid, resource]
        }, function (error) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function update(pageUuid, resource, resourceArray) {
    return new Promise(async function (resolve, reject) {
        await clear(pageUuid, resource);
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
            return [pageUuid, item, resource]
        });
        connection.query({
            sql: "INSERT INTO page_has_resource (page_uuid, resource_uuid, resource) VALUES ?",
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

function add(pageUuid, resource, resourceUuid, resourceData) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "INSERT INTO page_has_resource (page_uuid, resource_uuid, resource, resource_data) VALUES (?, ?, ?, ?)",
            values: [pageUuid, resourceUuid, resource, JSON.stringify(resourceData)]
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