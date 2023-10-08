import connection from "../setup/connection.js";


function get(orderUuid, resource) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM order_has_resource WHERE order_uuid=? AND resource=?",
            values: [orderUuid, resource]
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
            sql: "SELECT * FROM order_has_resource WHERE resource_uuid=? AND resource=?",
            values: [resourceUuid, resource]
        }, function (error, results) {
            if (error) {
                reject(error)
            } else {
                if (results.length > 0) {
                    resolve(results.map(function(item) {
                        return item.order_uuid
                    }))
                } else {
                    resolve(null)
                }
            }
        })
    })
}

function clear(orderUuid, resource) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "DELETE FROM order_has_resource WHERE order_uuid=? AND resource=?",
            values: [orderUuid, resource]
        }, function (error) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function getOrder(orderUuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM order_has_resource WHERE order_uuid=?",
            values: [orderUuid]
        }, function (error, results) {
            if (error) {
                reject(error)
            } else {
                if (results.length > 0) {
                    for (const item of results) {
                        item.resource_data = JSON.parse(item.resource_data)
                    }
                    resolve(results)
                } else {
                    resolve(null)
                }
            }
        })
    })
}

function update(orderUuid, resource, resourceArray) {
    return new Promise(async function (resolve, reject) {
        await clear(orderUuid, resource);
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
            return [orderUuid, item, resource]
        });
        connection.query({
            sql: "INSERT INTO order_has_resource (order_uuid, resource_uuid, resource) VALUES ?",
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

function add(orderUuid, resource, resourceUuid, resourceData) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "INSERT INTO order_has_resource (order_uuid, resource_uuid, resource, resource_data) VALUES (?, ?, ?, ?)",
            values: [orderUuid, resourceUuid, resource, JSON.stringify(resourceData)]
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
    getOrder,
    update,
    add
}