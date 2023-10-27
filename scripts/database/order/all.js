import connection from "../setup/connection.js";

function get() {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "SELECT * FROM `order`"
        }, function(error, results, fields) {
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

function getByResource(resource, resourceUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "SELECT * FROM `order` WHERE resource=? AND resource_uuid=?",
            values: [resource, resourceUuid]
        }, function (error, results, fields) {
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

export {
    get,
    getByResource
}