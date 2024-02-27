import connection from "../setup/connection.js";

function get() {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM locale"
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve(results.length > 0 ? results : null)
            }
        })
    })
}

function getByResource(resourceUuid, resource) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM locale WHERE resource=? AND resource_uuid=?",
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

export { get, getByResource }