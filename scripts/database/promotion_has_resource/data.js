import connection from "../setup/connection.js";

function get(promotionUuid, resource) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM promotion_has_resource WHERE promotion_uuid=? AND resource=?",
            values: [promotionUuid, resource]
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
            sql: "SELECT * FROM promotion_has_resource WHERE resource_uuid=? AND resource=?",
            values: [resourceUuid, resource]
        }, function (error, results) {
            if (error) {
                reject(error)
            } else {
                if (results.length > 0) {
                    resolve(results.map(function(item) {
                        return item.promotion_uuid
                    }))
                } else {
                    resolve(null)
                }
            }
        })
    })
}

function clear(promotionUuid, resource) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "DELETE FROM promotion_has_resource WHERE promotion_uuid=? AND resource=?",
            values: [promotionUuid, resource]
        }, function (error) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function getPromotion(promotionUuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM promotion_has_resource WHERE promotion_uuid=?",
            values: [promotionUuid]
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

function update(promotionUuid, resource, resourceArray) {
    return new Promise(async function (resolve, reject) {
        await clear(promotionUuid, resource);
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
            return [promotionUuid, item, resource]
        });
        connection.query({
            sql: "INSERT INTO promotion_has_resource (promotion_uuid, resource_uuid, resource) VALUES ?",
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
    getPromotion,
    update
};