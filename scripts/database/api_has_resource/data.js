import connection from "../setup/connection.js";

function get(apiUuid, resource) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM api_has_resource WHERE api_uuid=? AND resource=?",
            values: [apiUuid, resource]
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
            sql: "SELECT * FROM api_has_resource WHERE resource_uuid=? AND resource=?",
            values: [resourceUuid, resource]
        }, function (error, results) {
            if (error) {
                reject(error)
            } else {
                if (results.length > 0) {
                    resolve(results.map(function(item) {
                        return item.api_uuid
                    }))
                } else {
                    resolve(null)
                }
            }
        })
    })
}

function clear(apiUuid, resource) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "DELETE FROM api_has_resource WHERE api_uuid=? AND resource=?",
            values: [apiUuid, resource]
        }, function (error) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function getApi(apiUuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM api_has_resource WHERE api_uuid=?",
            values: [apiUuid]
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

function update(apiUuid, resource, resourceArray) {
    return new Promise(async function (resolve, reject) {
        await clear(apiUuid, resource);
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
            return [apiUuid, item, resource]
        });
        connection.query({
            sql: "INSERT INTO api_has_resource (api_uuid, resource_uuid, resource) VALUES ?",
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
    getApi,
    update
};