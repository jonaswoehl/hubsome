import connection from "../setup/connection.js";

function get(postUuid, resource) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM post_has_resource WHERE post_uuid=? AND resource=?",
            values: [postUuid, resource]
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
            sql: "SELECT * FROM post_has_resource WHERE resource_uuid=? AND resource=?",
            values: [resourceUuid, resource]
        }, function (error, results) {
            if (error) {
                reject(error)
            } else {
                if (results.length > 0) {
                    resolve(results.map(function(item) {
                        return item.post_uuid
                    }))
                } else {
                    resolve(null)
                }
            }
        })
    })
}

function clear(postUuid, resource) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "DELETE FROM post_has_resource WHERE post_uuid=? AND resource=?",
            values: [postUuid, resource]
        }, function (error) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function getPost(postUuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM post_has_resource WHERE post_uuid=?",
            values: [postUuid]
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

function update(postUuid, resource, resourceArray) {
    return new Promise(async function (resolve, reject) {
        await clear(postUuid, resource);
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
            return [postUuid, item, resource]
        });
        connection.query({
            sql: "INSERT INTO post_has_resource (post_uuid, resource_uuid, resource) VALUES ?",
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

function removePost(postUuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "DELETE FROM post_has_resource WHERE post_uuid=?",
            values: [postUuid]
        }, function (error, results) {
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
    getPost,
    update,
    removePost
};