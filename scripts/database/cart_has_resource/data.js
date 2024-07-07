import connection from "../setup/connection.js";
import { updateTimestamp } from "../cart/data.js";
const database = {
    cart: {
        data: {
            updateTimestamp
        }
    }
}


function get(cartUuid, resource) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM cart_has_resource WHERE cart_uuid=? AND resource=?",
            values: [cartUuid, resource]
        }, function (error, results) {
            if (error) {
                reject(error)
            } else {
                if (results.length > 0) {
                    resolve(results.map(function (item) {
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
            sql: "SELECT * FROM cart_has_resource WHERE resource_uuid=? AND resource=?",
            values: [resourceUuid, resource]
        }, function (error, results) {
            if (error) {
                reject(error)
            } else {
                if (results.length > 0) {
                    resolve(results.map(function (item) {
                        return item.cart_uuid
                    }))
                } else {
                    resolve(null)
                }
            }
        })
    })
}

function clear(cartUuid, resource) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "DELETE FROM cart_has_resource WHERE cart_uuid=? AND resource=?",
            values: [cartUuid, resource]
        }, function (error) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function getCart(cartUuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM cart_has_resource WHERE cart_uuid=?",
            values: [cartUuid]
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

function update(cartUuid, resource, resourceArray) {
    return new Promise(async function (resolve, reject) {
        await clear(cartUuid, resource);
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
            return [cartUuid, item, resource]
        });
        connection.query({
            sql: "INSERT INTO cart_has_resource (cart_uuid, resource_uuid, resource) VALUES ?",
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

function add(cartUuid, resource, resourceUuid) {
    return new Promise(function (resolve, reject) {
        if (!resourceUuid) {
            throw "missing resource uuid"
        }
        connection.query({
            sql: "INSERT INTO cart_has_resource (cart_uuid, resource_uuid, resource) VALUES (?, ?, ?)",
            values: [cartUuid, resourceUuid, resource]
        }, async function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                await database.cart.data.updateTimestamp(cartUuid);
                resolve()
            }
        })
    })
}

function remove(cartUuid, resource, resourceUuid) {
    return new Promise(function (resolve, reject) {
        if (!resourceUuid) {
            throw "missing resource uuid"
        }
        connection.query({
            sql: "DELETE FROM cart_has_resource WHERE cart_uuid=? AND resource_uuid=? AND resource=?",
            values: [cartUuid, resourceUuid, resource]
        }, async function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                await database.cart.data.updateTimestamp(cartUuid);
                resolve()
            }
        })
    })
}

export {
    get,
    getByResource,
    clear,
    getCart,
    update,
    add,
    remove
}