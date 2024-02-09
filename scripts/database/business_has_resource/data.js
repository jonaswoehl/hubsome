import connection from "../setup/connection.js";


function get(businessUuid, resource) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM business_has_resource WHERE business_uuid=? AND resource=?",
            values: [businessUuid, resource]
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
            sql: "SELECT * FROM business_has_resource WHERE resource_uuid=? AND resource=?",
            values: [resourceUuid, resource]
        }, function (error, results) {
            if (error) {
                reject(error)
            } else {
                if (results.length > 0) {
                    resolve(results.map(function(item) {
                        return item.business_uuid
                    }))
                } else {
                    resolve(null)
                }
            }
        })
    })
}

function clear(businessUuid, resource) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "DELETE FROM business_has_resource WHERE business_uuid=? AND resource=?",
            values: [businessUuid, resource]
        }, function (error) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function update(businessUuid, resource, resourceArray) {
    return new Promise(async function (resolve, reject) {
        await clear(businessUuid, resource);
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
            return [businessUuid, item, resource]
        });
        connection.query({
            sql: "INSERT INTO business_has_resource (business_uuid, resource_uuid, resource) VALUES ?",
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

function add(businessUuid, resource, resourceUuid, resourceData) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "INSERT INTO business_has_resource (business_uuid, resource_uuid, resource, resource_data) VALUES (?, ?, ?, ?)",
            values: [businessUuid, resourceUuid, resource, JSON.stringify(resourceData)]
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