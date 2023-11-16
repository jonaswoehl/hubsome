import connection from "../setup/connection.js";


function get(policyUuid, resource) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM policy_has_resource WHERE policy_uuid=? AND resource=?",
            values: [policyUuid, resource]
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
            sql: "SELECT * FROM policy_has_resource WHERE resource_uuid=? AND resource=?",
            values: [resourceUuid, resource]
        }, function (error, results) {
            if (error) {
                reject(error)
            } else {
                if (results.length > 0) {
                    resolve(results.map(function(item) {
                        return item.policy_uuid
                    }))
                } else {
                    resolve(null)
                }
            }
        })
    })
}

function clear(policyUuid, resource) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "DELETE FROM policy_has_resource WHERE policy_uuid=? AND resource=?",
            values: [policyUuid, resource]
        }, function (error) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function update(policyUuid, resource, resourceArray) {
    return new Promise(async function (resolve, reject) {
        await clear(policyUuid, resource);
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
            return [policyUuid, item, resource]
        });
        connection.query({
            sql: "INSERT INTO policy_has_resource (policy_uuid, resource_uuid, resource) VALUES ?",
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

function add(policyUuid, resource, resourceUuid, resourceData) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "INSERT INTO policy_has_resource (policy_uuid, resource_uuid, resource, resource_data) VALUES (?, ?, ?, ?)",
            values: [policyUuid, resourceUuid, resource, JSON.stringify(resourceData)]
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